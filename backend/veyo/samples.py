"""Real brand advertisements with known target annotations, for trying Veyo immediately.

Public-domain and CC0 ads (Wikimedia Commons) ship in the repository. Nike's 2025
"Why Do It?" campaign stills are Nike press assets: they are downloaded from Nike's
newsroom by `scripts/fetch_samples.py` and are not redistributed in git. All boxes use
the 640-pixel-wide sample files' pixel grid.
"""
from fastapi import APIRouter, Request
from fastapi.responses import FileResponse
from .dependencies import Repo
from .ingest import decode_upload, png_bytes
from .routes_projects import PROJECT_LIMIT

NIKE_NEWSROOM = "https://about.nike.com/en/newsroom/releases/nike-why-do-it-campaign"
NIKE_CREDIT = {"source": NIKE_NEWSROOM, "credit": "NIKE, Inc. newsroom press asset",
               "license": "Press asset, editorial use. Downloaded locally; not redistributed."}
NIKE_LOGO = {"id": "swoosh", "label": "Swoosh", "role": "logo", "box": [48, 692, 112, 722], "priority": 3}

SAMPLES: dict[str, dict] = {
    "nike-why-do-it": {
        "name": "Why Do It? — Tara Davis-Woodhall", "brand": "Nike", "year": 2025, "objective": "awareness",
        "file": "nike-why-do-it.jpg", **NIKE_CREDIT,
        "targets": [
            {"id": "athlete", "label": "Athlete", "role": "product", "box": [90, 60, 480, 470], "priority": 2},
            {"id": "headline", "label": "Headline", "role": "headline", "box": [50, 478, 510, 670], "priority": 3},
            NIKE_LOGO]},
    "nike-alcaraz": {
        "name": "Why Do It? — Carlos Alcaraz", "brand": "Nike", "year": 2025, "objective": "awareness",
        "file": "nike-alcaraz.jpg", **NIKE_CREDIT,
        "targets": [
            {"id": "athlete", "label": "Athlete", "role": "product", "box": [310, 170, 620, 440], "priority": 2},
            {"id": "title", "label": "Campaign title", "role": "headline", "box": [50, 370, 545, 418], "priority": 2},
            {"id": "quote", "label": "Quote", "role": "headline", "box": [50, 428, 580, 590], "priority": 1},
            NIKE_LOGO]},
    "nike-clark": {
        "name": "Why Do It? — Caitlin Clark", "brand": "Nike", "year": 2025, "objective": "awareness",
        "file": "nike-clark.jpg", **NIKE_CREDIT,
        "targets": [
            {"id": "athlete", "label": "Athlete", "role": "product", "box": [245, 90, 500, 370], "priority": 2},
            {"id": "title", "label": "Campaign title", "role": "headline", "box": [50, 370, 545, 418], "priority": 2},
            {"id": "quote", "label": "Quote", "role": "headline", "box": [50, 428, 580, 595], "priority": 1},
            NIKE_LOGO]},
    "nike-affordable-sweat": {
        "name": "Affordable Sweat — Windrunner", "brand": "Nike", "year": 1986, "objective": "consideration",
        "file": "nike-affordable-sweat.jpg",
        "source": "https://commons.wikimedia.org/wiki/File:Affordable_Sweat_Nike_Ad_(published_in_Sports_Illustrated,_1986-08-11).jpg",
        "credit": "Nike print ad, Sports Illustrated, Aug 11 1986", "license": "Public domain (Wikimedia Commons)",
        "targets": [
            {"id": "shoe", "label": "Windrunner", "role": "product", "box": [140, 260, 640, 730], "priority": 3},
            {"id": "headline", "label": "Headline", "role": "headline", "box": [172, 58, 488, 96], "priority": 2},
            {"id": "copy", "label": "Body copy", "role": "other", "box": [42, 768, 516, 824], "priority": 1},
            {"id": "logo", "label": "Nike Air logo", "role": "logo", "box": [518, 783, 582, 826], "priority": 2}]},
    "coca-cola-1940": {
        "name": "Limonade Gazeuse — Swiss poster", "brand": "Coca-Cola", "year": 1940, "objective": "awareness",
        "file": "coca-cola-1940.jpg",
        "source": "https://commons.wikimedia.org/wiki/File:Poster_Coca-Cola_Switzerland_c1940.jpg",
        "credit": "Coca-Cola poster, Switzerland, c. 1940", "license": "Public domain (Wikimedia Commons)",
        "targets": [
            {"id": "bottle", "label": "Bottle", "role": "product", "box": [150, 50, 385, 760], "priority": 2},
            {"id": "script", "label": "Coca-Cola script", "role": "logo", "box": [165, 318, 365, 378], "priority": 3}]},
    "coca-cola-1922": {
        "name": "Buvez Coca-Cola — French poster", "brand": "Coca-Cola", "year": 1922, "objective": "awareness",
        "file": "coca-cola-1922.jpg",
        "source": "https://commons.wikimedia.org/wiki/File:Coca-cola_ad_from_France_in_1922.jpg",
        "credit": "Coca-Cola poster, France, 1922", "license": "Public domain (Wikimedia Commons)",
        "targets": [
            {"id": "logo", "label": "Coca-Cola script", "role": "logo", "box": [40, 630, 580, 762], "priority": 3},
            {"id": "bottle", "label": "Bottle in hand", "role": "product", "box": [205, 160, 310, 290], "priority": 2},
            {"id": "tagline", "label": "Tagline", "role": "headline", "box": [90, 762, 560, 797], "priority": 1},
            {"id": "bear", "label": "Polar bear", "role": "other", "box": [330, 160, 480, 600], "priority": 1}]},
}
router = APIRouter(prefix="/api/samples", tags=["examples"])


def _public(sample_id: str, sample: dict, available: bool) -> dict:
    return {"id": sample_id, "available": available, "image": f"/api/samples/{sample_id}/image",
            **{k: sample[k] for k in ("name", "brand", "year", "objective", "source", "credit", "license")},
            "target_count": len(sample["targets"])}


@router.get("")
def list_samples(request: Request):
    directory = request.app.state.settings.samples_dir
    return [_public(i, s, (directory / s["file"]).is_file()) for i, s in SAMPLES.items()]


@router.get("/{sample_id}/image")
def sample_image(sample_id: str, request: Request):
    if sample_id not in SAMPLES:
        raise FileNotFoundError("Sample not found.")
    path = request.app.state.settings.samples_dir / SAMPLES[sample_id]["file"]
    if not path.is_file():
        raise FileNotFoundError("Sample not downloaded.")
    return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "public, max-age=86400"})


@router.post("/{sample_id}", status_code=201)
def create_sample(sample_id: str, request: Request, repo: Repo):
    if sample_id not in SAMPLES:
        raise FileNotFoundError("Sample not found.")
    settings = request.app.state.settings
    sample = SAMPLES[sample_id]
    path = settings.samples_dir / sample["file"]
    if not path.is_file():
        raise ValueError("This example has not been downloaded. Run scripts/fetch_samples.py.")
    if repo.count_projects() >= PROJECT_LIMIT:
        raise ValueError("This workspace has reached its 50-campaign limit.")
    image, source = decode_upload(path.read_bytes(), settings)
    if image.width != 640:
        raise ValueError("Example image does not match its annotation grid.")
    project = repo.create_project(sample["name"], sample["objective"], brand=sample["brand"],
                                  source={k: sample[k] for k in ("source", "credit", "license", "year")})
    repo.create_asset(project["id"], png_bytes(image), *image.size, "Original",
                      {"kind": "sample", "sample": sample_id, **source}, targets=sample["targets"], confirmed=True)
    return repo.project(project["id"])
