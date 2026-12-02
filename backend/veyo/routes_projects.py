"""Campaign library, campaign priorities, and project lifecycle endpoints."""
from fastapi import APIRouter, File, Form, Request, UploadFile
from fastapi.responses import Response
from .dependencies import Repo
from .ingest import decode_upload, png_bytes
from .schemas import CampaignPlan, ProjectPatch
from .exports import project_archive

router = APIRouter(prefix="/api/projects", tags=["projects"])
PROJECT_LIMIT = 50


@router.get("")
def list_projects(repo: Repo):
    return repo.list_projects()


@router.post("", status_code=201)
def create_project(request: Request, repo: Repo, image: UploadFile = File(...),
                   name: str = Form("Untitled creative", min_length=1, max_length=100),
                   objective: str = Form("awareness")):
    settings = request.app.state.settings
    if repo.count_projects() >= PROJECT_LIMIT:
        raise ValueError("This workspace has reached its 50-campaign limit.")
    data = image.file.read(settings.max_upload_bytes+1)
    canonical, source = decode_upload(data, settings)
    project = repo.create_project(name, objective)
    repo.create_asset(project["id"], png_bytes(canonical), *canonical.size, "Original", {"kind": "upload", **source})
    return repo.project(project["id"])


@router.get("/{project_id}")
def get_project(project_id: str, repo: Repo):
    return repo.project(project_id)


@router.patch("/{project_id}")
def update_project(project_id: str, patch: ProjectPatch, repo: Repo):
    return repo.update_project(project_id, name=patch.name, archived=patch.archived)


@router.put("/{project_id}/campaign")
def set_campaign(project_id: str, plan: CampaignPlan, repo: Repo):
    """Set the objective and per-role weights. Past analyses keep the plan they were scored with."""
    return repo.set_campaign(project_id, plan.objective, plan.resolved_weights())


@router.get("/{project_id}/export")
def export_project(project_id: str, repo: Repo):
    return Response(project_archive(repo, project_id), media_type="application/zip",
                    headers={"Content-Disposition": 'attachment; filename="veyo-campaign.zip"',
                             "Cache-Control": "private, no-store"})
