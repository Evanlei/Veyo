"""Controlled experiments: one bounded image adjustment, measured before and after.

An experiment creates a revised variant with identical dimensions and target geometry,
analyzes both variants with the same model and campaign plan, and stores the per-target
and priority-weighted changes. Losing experiments are kept, never hidden.
"""
from io import BytesIO
from PIL import Image
from .adjustments import adjust_image
from .comparisons import compare_run_records
from .ingest import png_bytes
from .repository import Repository
from .schemas import Adjustment

VARIANT_LIMIT = 100


def make_adjusted_variant(repo: Repository, asset: dict, adjustment: Adjustment, confirmed: bool) -> dict:
    if repo.count_assets(asset["project_id"]) >= VARIANT_LIMIT:
        raise ValueError("This campaign has reached its 100-variant limit.")
    image = Image.open(BytesIO(repo.store.get(repo.key("assets", asset["id"], "image.png")))).convert("RGB")
    result, evidence = adjust_image(image, adjustment, asset["targets"])
    return repo.create_asset(asset["project_id"], png_bytes(result), *result.size, adjustment.label, evidence,
                             parent_id=asset["id"], targets=asset["targets"], confirmed=confirmed)


def run_experiment(repo: Repository, analysis, asset_id: str, adjustment: Adjustment,
                   hypothesis: str | None = None, origin="manual", review_id: str | None = None) -> dict:
    source = repo.asset(asset_id)
    if not source["confirmed"] or not source["targets"]:
        raise ValueError("Mark and confirm targets on this variant before running an experiment.")
    if review_id:
        repo.review(review_id)
    experiment = repo.create_experiment(source, adjustment.model_dump(), hypothesis, origin, review_id)
    try:
        before = analysis.latest_matching_run(repo, source) or analysis.run(repo, source["id"])
        revised = make_adjusted_variant(repo, source, adjustment, confirmed=True)
        experiment = repo.update_experiment(experiment["id"], revised_asset_id=revised["id"], before_run_id=before["id"])
        after = analysis.run(repo, revised["id"])
        comparison = compare_run_records(before, after)
        result = {"targets": [{k: pair[k] for k in ("label", "role", "delta_pp", "relative_delta")}
                              | {"before": pair["before"]["attention_share"], "after": pair["after"]["attention_share"]}
                              for pair in comparison["targets"]],
                  "campaign": comparison["campaign"],
                  "changed_pixel_share": revised["provenance"]["changed_pixel_share"]}
        return repo.update_experiment(experiment["id"], after_run_id=after["id"], status="completed", result=result)
    except Exception as exc:
        repo.update_experiment(experiment["id"], status="failed",
                               error=str(exc) if isinstance(exc, ValueError) else "The experiment could not be completed.")
        raise
