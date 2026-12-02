"""Create an adjustment as a new variant, preserving the original and its evidence."""
from fastapi import APIRouter
from .dependencies import Repo
from .schemas import Adjustment
from .experiments import make_adjusted_variant

router = APIRouter(prefix="/api/assets", tags=["adjustments"])


@router.post("/{asset_id}/adjust", status_code=201)
def adjust(asset_id: str, adjustment: Adjustment, repo: Repo):
    return make_adjusted_variant(repo, repo.asset(asset_id), adjustment, confirmed=False)
