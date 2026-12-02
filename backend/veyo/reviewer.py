"""Creative review chain: Claude reads the ad and its measured attention, then proposes experiments.

The chain is a LangChain pipeline (message builder -> chat model -> Pydantic parser). Its
output is constrained to what Veyo can actually test: bounded brightness, contrast,
saturation, and sharpness changes inside one marked target. Every suggestion is a
hypothesis; nothing is applied until a person runs it, and DeepGaze measures the result.
"""
from __future__ import annotations

import base64
from io import BytesIO
import json
import os

from PIL import Image
from pydantic import BaseModel, Field


DEFAULT_MODEL = "claude-opus-5-5"
SYSTEM = """You are a senior creative strategist reviewing a print or social ad for a brand team.
You receive the ad image and the output of a visual-attention model (DeepGaze IIE): for each
marked element, the share of predicted fixation probability it receives, its share of the image
area, and the campaign's priority weight. Attention share is a model prediction, not measured
viewer behaviour; say "predicted" when you refer to it.

Write a short, specific review, then propose up to three controlled experiments. Each experiment
changes exactly one marked target with bounded global adjustments, which Veyo will apply and
re-measure. You cannot move, resize, recolor, retype, or regenerate anything. Valid ranges:
brightness 0.65-1.35, contrast 0.65-1.5, saturation 0-1.5, sharpness 0-2 (1.0 = unchanged).
Prefer experiments that move attention toward the highest-weighted targets the plan cares about.
"""


class SuggestedExperiment(BaseModel):
    target_id: str = Field(description="The id of the one marked target to adjust.")
    label: str = Field(max_length=60, description="Short name, e.g. 'Brighter swoosh'.")
    brightness: float = 1.0
    contrast: float = 1.0
    saturation: float = 1.0
    sharpness: float = 1.0
    hypothesis: str = Field(max_length=300, description="What should change in predicted attention, and why.")


class ReviewBrief(BaseModel):
    headline: str = Field(max_length=120, description="One-sentence verdict on where attention lands.")
    observations: list[str] = Field(max_length=4, description="Specific observations tied to the numbers.")
    experiments: list[SuggestedExperiment] = Field(max_length=3)


def _image_block(image_bytes: bytes) -> dict:
    with Image.open(BytesIO(image_bytes)) as source:
        image = source.convert("RGB")
    image.thumbnail((1024, 1024))
    out = BytesIO()
    image.save(out, "JPEG", quality=85)
    return {"type": "image", "base64": base64.b64encode(out.getvalue()).decode(), "mime_type": "image/jpeg"}


def review_context(project: dict, run: dict) -> dict:
    campaign = run["campaign"]
    weights = {t["id"]: t for t in campaign["targets"]}
    return {
        "campaign": project["name"], "brand": project.get("brand"), "objective": campaign["objective"],
        "image": {"width": run["width"], "height": run["height"]},
        "targets": [{"id": t["id"], "label": t["label"], "role": t["role"], "priority_weight": weights[t["id"]]["weight"],
                     "planned_rank": weights[t["id"]]["planned_rank"], "attention_rank": weights[t["id"]]["actual_rank"],
                     "box": t["box"], "attention_share": round(t["attention_share"], 4),
                     "area_share": round(t["area_share"], 4), "relative_attention": round(t["relative_attention"], 2)}
                    for t in run["metrics"]["targets"]],
        "priority_weighted_attention": round(campaign["weighted_share"], 4),
        "priority_weighted_lift": round(campaign["weighted_lift"], 2),
        "competing_regions_outside_targets": [{"box": r["box"], "attention_share": round(r["attention_share"], 4)}
                                              for r in run.get("competing_regions") or []],
    }


def build_chain(llm):
    from langchain_core.messages import HumanMessage, SystemMessage
    from langchain_core.output_parsers import PydanticOutputParser
    from langchain_core.runnables import RunnableLambda

    parser = PydanticOutputParser(pydantic_object=ReviewBrief)

    def to_messages(inputs: dict):
        return [SystemMessage(SYSTEM + "\n" + parser.get_format_instructions()),
                HumanMessage(content=[
                    _image_block(inputs["image_bytes"]),
                    {"type": "text", "text": "Measured attention for this creative:\n"
                                             + json.dumps(inputs["context"], indent=2)},
                ])]

    return RunnableLambda(to_messages) | llm | parser


def sanitize(brief: ReviewBrief, targets: list[dict]) -> dict:
    """Keep only experiments Veyo can run on this variant, clamped to the supported ranges."""
    ids = {t["id"] for t in targets}
    # Mirrors the Adjustment schema bounds so every kept suggestion is directly runnable.
    bounds = {"brightness": (0.65, 1.35), "contrast": (0.65, 1.5), "saturation": (0.0, 1.5), "sharpness": (0.0, 2.0)}
    experiments = []
    for suggestion in brief.experiments:
        if suggestion.target_id not in ids:
            continue
        values = {k: round(min(max(getattr(suggestion, k), lo), hi), 3) for k, (lo, hi) in bounds.items()}
        if all(abs(v - 1.0) < 0.02 for v in values.values()):
            continue
        experiments.append({"target_id": suggestion.target_id, "label": suggestion.label[:60],
                            "hypothesis": suggestion.hypothesis[:300], **values})
    return {"headline": brief.headline, "observations": brief.observations[:4], "experiments": experiments[:3]}


class Reviewer:
    """Lazily built LangChain reviewer. Disabled, with a clear message, when no key is set."""

    def __init__(self, llm=None, model: str | None = None):
        self.model = model or os.getenv("VEYO_REVIEW_MODEL", DEFAULT_MODEL)
        self._llm = llm

    @property
    def configured(self) -> bool:
        return self._llm is not None or bool(os.getenv("ANTHROPIC_API_KEY"))

    @property
    def status(self) -> dict:
        return {"configured": self.configured, "model": self.model}

    def chain(self):
        if self._llm is None:
            if not self.configured:
                raise ReviewerUnavailable("Creative review needs ANTHROPIC_API_KEY on the server.")
            from langchain_anthropic import ChatAnthropic
            self._llm = ChatAnthropic(model=self.model, max_tokens=8000, timeout=120, max_retries=2)
        return build_chain(self._llm)

    def review(self, project: dict, run: dict, image_bytes: bytes) -> dict:
        brief = self.chain().invoke({"context": review_context(project, run), "image_bytes": image_bytes})
        return sanitize(brief, run["metrics"]["targets"])


class ReviewerUnavailable(RuntimeError):
    pass
