"""Comparisons and controlled experiments."""
from fastapi import APIRouter, Request
from .dependencies import Repo
from .comparisons import compare_runs
from .experiments import run_experiment
from .schemas import ComparisonRequest, ExperimentRequest

router = APIRouter(prefix="/api", tags=["experiments"])


@router.post("/comparisons")
def compare(comparison: ComparisonRequest, repo: Repo):
    return compare_runs(repo, comparison.before_run_id, comparison.after_run_id)


@router.post("/assets/{asset_id}/experiments", status_code=201)
def create_experiment(asset_id: str, body: ExperimentRequest, request: Request, repo: Repo):
    return run_experiment(repo, request.app.state.analysis, asset_id, body.adjustment,
                          body.hypothesis, body.origin, body.review_id)


@router.get("/experiments/{experiment_id}")
def get_experiment(experiment_id: str, repo: Repo):
    return repo.experiment(experiment_id)
