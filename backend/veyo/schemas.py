"""Validated request contracts in canonical pixel coordinates."""
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, StrictInt, model_validator

Role = Literal["product", "headline", "logo", "cta", "other"]
Objective = Literal["awareness", "consideration", "conversion"]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Target(StrictModel):
    id: str = Field(pattern=r"^[a-zA-Z0-9_-]{1,64}$")
    label: str = Field(min_length=1, max_length=80)
    role: Role = "product"
    box: tuple[StrictInt, StrictInt, StrictInt, StrictInt]
    priority: int = Field(default=1, ge=1, le=3, strict=True)

    @model_validator(mode="after")
    def valid_box(self):
        l, t, r, b = self.box
        if not (0 <= l < r and 0 <= t < b):
            raise ValueError("Target must have positive area and nonnegative coordinates.")
        return self


class Annotation(StrictModel):
    targets: list[Target] = Field(max_length=8)
    confirmed: bool = True

    @model_validator(mode="after")
    def unique_targets(self):
        if len({t.id for t in self.targets}) != len(self.targets):
            raise ValueError("Target IDs must be unique.")
        return self


class ProjectPatch(StrictModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    archived: bool | None = None


class Adjustment(StrictModel):
    label: str = Field(default="Controlled adjustment", min_length=1, max_length=100)
    brightness: float = Field(default=1, ge=0.65, le=1.35)
    contrast: float = Field(default=1, ge=0.65, le=1.5)
    saturation: float = Field(default=1, ge=0, le=1.5)
    sharpness: float = Field(default=1, ge=0, le=2)
    target_id: str | None = None


class ComparisonRequest(StrictModel):
    before_run_id: str = Field(pattern=r"^[a-f0-9]{32}$")
    after_run_id: str = Field(pattern=r"^[a-f0-9]{32}$")


class CampaignPlan(StrictModel):
    objective: Objective = "awareness"
    weights: dict[Role, int] | None = None

    @model_validator(mode="after")
    def valid_weights(self):
        for value in (self.weights or {}).values():
            if isinstance(value, bool) or not 1 <= value <= 5:
                raise ValueError("Campaign weights must be whole numbers from 1 to 5.")
        return self

    def resolved_weights(self) -> dict[str, int]:
        from .campaign import default_weights
        return {**default_weights(self.objective), **(self.weights or {})}


class ExperimentRequest(StrictModel):
    adjustment: Adjustment
    hypothesis: str | None = Field(default=None, max_length=400)
    origin: Literal["manual", "review"] = "manual"
    review_id: str | None = Field(default=None, pattern=r"^[a-f0-9]{32}$")
