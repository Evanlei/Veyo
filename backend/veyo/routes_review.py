"""LangChain creative review of a completed analysis."""
import logging
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from .dependencies import Repo
from .reviewer import ReviewerUnavailable

router = APIRouter(prefix="/api", tags=["review"])


@router.post("/runs/{run_id}/review", status_code=201)
def review_run(run_id: str, request: Request, repo: Repo):
    run = repo.run(run_id)
    if run["status"] != "completed":
        raise ValueError("Review a completed analysis.")
    reviewer = request.app.state.reviewer
    project = repo.project(run["project_id"])
    try:
        brief = reviewer.review(project, run, repo.store.get(repo.key("assets", run["asset_id"], "image.png")))
    except ReviewerUnavailable as exc:
        return JSONResponse({"detail": str(exc)}, status_code=503)
    except Exception as exc:  # Provider or parsing failure: report it, never invent a brief.
        logging.getLogger("veyo").warning("Creative review failed", exc_info=exc)
        return JSONResponse({"detail": "The review model did not return a usable brief. Try again."}, status_code=502)
    return repo.save_review(run, reviewer.model, brief)
