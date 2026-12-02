"""Record a read-only demo from genuine DeepGaze IIE runs, for static hosting (Vercel).

Drives the real API in-process — real model, real campaign scoring, real experiments —
then writes the JSON responses and rendered images to frontend/public/demo/. The
frontend replays them when built with VITE_DEMO=1. Only the public-domain examples are
recorded; Nike's 2025 press stills are never published.

    VEYO_DEMO_DATABASE_URL=postgresql+psycopg://... backend/.venv/bin/python scripts/record_demo.py

Without VEYO_DEMO_DATABASE_URL an in-memory SQLite database is used.
"""
from __future__ import annotations

from datetime import datetime, timezone
from io import BytesIO
from itertools import permutations
import json
import os
from pathlib import Path
import secrets
import shutil
import sys
import tempfile

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from fastapi.testclient import TestClient  # noqa: E402
from veyo import db  # noqa: E402
from veyo.app import create_app  # noqa: E402
from veyo.config import Settings  # noqa: E402
from veyo.reviewer import Reviewer  # noqa: E402

OUT = ROOT / "frontend" / "public" / "demo"
PUBLIC = ("nike-affordable-sweat", "coca-cola-1940", "coca-cola-1922")
EXPERIMENTS = {
    "nike-affordable-sweat": [
        {"label": "Brighter Nike Air logo", "brightness": 1.3, "contrast": 1.3, "target_id": "logo",
         "hypothesis": "A brighter, crisper logo should take attention from the body copy beside it."},
        {"label": "Muted shoe", "saturation": 0.6, "target_id": "shoe",
         "hypothesis": "Desaturating the shoe may push attention toward the headline."},
    ],
    "coca-cola-1940": [
        {"label": "Higher-contrast script", "contrast": 1.4, "target_id": "script",
         "hypothesis": "More contrast on the script should lift the logo inside the bottle."},
    ],
    "coca-cola-1922": [
        {"label": "Brighter bottle in hand", "brightness": 1.3, "saturation": 1.3, "target_id": "bottle",
         "hypothesis": "The product barely registers; a brighter bottle should draw more attention."},
    ],
}


def save_image(data: bytes, path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.open(BytesIO(data)).save(path, "WEBP", quality=86, method=6)


def write_json(path: Path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, separators=(",", ":"), allow_nan=False))


def main():
    url = os.getenv("VEYO_DEMO_DATABASE_URL", "sqlite://")
    engine = db.connect(url)
    if not url.startswith("sqlite"):
        with engine.begin() as conn:
            for table in reversed(db.metadata.sorted_tables):
                conn.execute(table.delete())
    with tempfile.TemporaryDirectory() as storage:
        settings = Settings(Path(storage), None, ())
        client = TestClient(create_app(settings, database=engine, reviewer=Reviewer(llm=None)))
        headers = {"X-Workspace-Key": secrets.token_hex(32)}

        def call(method, path, **kwargs):
            response = client.request(method, f"/api/{path}", headers=headers, **kwargs)
            if response.status_code >= 400:
                raise SystemExit(f"{method} {path}: {response.status_code} {response.text}")
            return response

        projects = {}
        for sample_id in PUBLIC:
            project = call("POST", f"samples/{sample_id}").json()
            original = project["assets"][0]
            print(f"{sample_id}: analyzing", flush=True)
            call("POST", f"assets/{original['id']}/analyze")
            for spec in EXPERIMENTS[sample_id]:
                hypothesis = spec.pop("hypothesis")
                result = call("POST", f"assets/{original['id']}/experiments",
                              json={"adjustment": spec, "hypothesis": hypothesis}).json()
                print(f"  {spec['label']}: {result['result']['campaign']['delta_pp']:+.3f} pp priority share", flush=True)
            projects[sample_id] = call("GET", f"projects/{project['id']}").json()

        if OUT.exists():
            shutil.rmtree(OUT)
        write_json(OUT / "projects.json", call("GET", "projects").json())
        for sample_id, project in projects.items():
            write_json(OUT / "projects" / f"{project['id']}.json", project)
            for asset in project["assets"]:
                save_image(call("GET", f"assets/{asset['id']}/image").content, OUT / "assets" / f"{asset['id']}.webp")
            completed = [r for r in project["runs"] if r["status"] == "completed"]
            for run in completed:
                for name in ("heatmap", "overlay"):
                    save_image(call("GET", f"runs/{run['id']}/{name}.png").content, OUT / "runs" / run["id"] / f"{name}.webp")
            for before, after in permutations(completed, 2):
                comparison = client.post("/api/comparisons", headers=headers,
                                         json={"before_run_id": before["id"], "after_run_id": after["id"]})
                if comparison.status_code == 200:
                    write_json(OUT / "comparisons" / f"{before['id']}_{after['id']}.json", comparison.json())

        samples = []
        for sample in call("GET", "samples").json():
            if sample["id"] not in projects:
                continue
            save_image(call("GET", f"samples/{sample['id']}/image").content, OUT / "samples" / f"{sample['id']}.webp")
            samples.append({**sample, "image": f"/demo/samples/{sample['id']}.webp",
                            "demo_project": projects[sample["id"]]["id"]})
        write_json(OUT / "samples.json", samples)
        health = call("GET", "health").json()
        write_json(OUT / "health.json", {**health, "loaded": True, "busy": False,
                                         "demo": {"recorded_at": datetime.now(timezone.utc).isoformat()}})
    size = sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file())
    print(f"Wrote {OUT.relative_to(ROOT)} ({size/1e6:.1f} MB)")


if __name__ == "__main__":
    main()
