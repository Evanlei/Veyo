"""Workspace-scoped records in PostgreSQL; image and map bytes in the object store.

Every query filters by the workspace digest, so another key's IDs resolve as not found.
Completed analyses keep their own target snapshot and score rows: editing the current
annotations or campaign priorities never rewrites a past result.
"""
from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import re
from uuid import uuid4

from sqlalchemy import delete, insert, select, update
from sqlalchemy.engine import Engine

from . import db
from .campaign import default_weights


def now() -> datetime:
    return datetime.now(timezone.utc)


def new_id() -> str:
    return uuid4().hex


def iso(value: datetime | None) -> str | None:
    if value is None:
        return None
    if value.tzinfo is None:  # SQLite returns naive UTC values.
        value = value.replace(tzinfo=timezone.utc)
    return value.isoformat()


def _check_id(identity: str):
    if not isinstance(identity, str) or not re.fullmatch(r"[a-f0-9]{32}", identity):
        raise FileNotFoundError("Record not found.")


class Repository:
    def __init__(self, store, engine: Engine, workspace: str):
        self.store = store
        self.engine = engine
        self.workspace = workspace
        self.prefix = f"workspaces/{workspace}"

    # ---- object storage keys -------------------------------------------------
    def key(self, category: str, identity: str, filename: str) -> str:
        if category not in {"assets", "runs"}:
            raise FileNotFoundError("Record not found.")
        _check_id(identity)
        return f"{self.prefix}/{category}/{identity}/{filename}"

    # ---- projects ------------------------------------------------------------
    def _project_row(self, conn, project_id: str):
        _check_id(project_id)
        row = conn.execute(select(db.projects).where(
            db.projects.c.id == project_id, db.projects.c.workspace == self.workspace)).mappings().first()
        if row is None:
            raise FileNotFoundError("Project not found.")
        return row

    def _weights(self, conn, project_id: str) -> dict[str, int]:
        rows = conn.execute(select(db.campaign_priorities).where(
            db.campaign_priorities.c.project_id == project_id)).mappings()
        return {r["role"]: r["weight"] for r in rows}

    def _project_dict(self, conn, row) -> dict:
        return {"id": row["id"], "name": row["name"], "brand": row["brand"],
                "archived": row["archived"], "created_at": iso(row["created_at"]),
                "source": row["source"],
                "campaign": {"objective": row["objective"], "weights": self._weights(conn, row["id"])}}

    def count_projects(self) -> int:
        with self.engine.connect() as conn:
            return len(conn.execute(select(db.projects.c.id).where(
                db.projects.c.workspace == self.workspace)).all())

    def create_project(self, name: str, objective="awareness", brand=None, source=None) -> dict:
        identity = new_id()
        weights = default_weights(objective)
        with self.engine.begin() as conn:
            conn.execute(insert(db.projects).values(
                id=identity, workspace=self.workspace, name=name[:100], brand=brand,
                objective=objective, archived=False, source=source, created_at=now()))
            conn.execute(insert(db.campaign_priorities), [
                {"project_id": identity, "role": role, "weight": weight} for role, weight in weights.items()])
            return self._project_dict(conn, self._project_row(conn, identity))

    def update_project(self, project_id: str, name=None, archived=None) -> dict:
        with self.engine.begin() as conn:
            self._project_row(conn, project_id)
            values = {k: v for k, v in {"name": name, "archived": archived}.items() if v is not None}
            if values:
                conn.execute(update(db.projects).where(db.projects.c.id == project_id).values(**values))
            return self._project_dict(conn, self._project_row(conn, project_id))

    def set_campaign(self, project_id: str, objective: str, weights: dict[str, int]) -> dict:
        with self.engine.begin() as conn:
            self._project_row(conn, project_id)
            conn.execute(update(db.projects).where(db.projects.c.id == project_id).values(objective=objective))
            conn.execute(delete(db.campaign_priorities).where(db.campaign_priorities.c.project_id == project_id))
            conn.execute(insert(db.campaign_priorities), [
                {"project_id": project_id, "role": role, "weight": int(weight)} for role, weight in weights.items()])
            return self._project_dict(conn, self._project_row(conn, project_id))

    def campaign(self, project_id: str) -> dict:
        with self.engine.connect() as conn:
            return self._project_dict(conn, self._project_row(conn, project_id))["campaign"]

    def list_projects(self) -> list[dict]:
        with self.engine.connect() as conn:
            rows = conn.execute(select(db.projects).where(db.projects.c.workspace == self.workspace)
                                .order_by(db.projects.c.created_at.desc())).mappings().all()
            result = []
            for row in rows:
                project = self._project_dict(conn, row)
                assets = self._assets(conn, row["id"])
                runs = [r for r in self._runs(conn, row["id"]) if r["status"] == "completed"]
                project.update(cover_asset=assets[-1] if assets else None, asset_count=len(assets),
                               analysis_count=len(runs), latest_run=runs[0] if runs else None,
                               experiment_count=len(self._experiments(conn, row["id"])))
                result.append(project)
            return result

    def project(self, project_id: str) -> dict:
        from .recovery import recover_interrupted_runs
        with self.engine.connect() as conn:
            project = self._project_dict(conn, self._project_row(conn, project_id))
            runs = self._runs(conn, project_id)
            assets = self._assets(conn, project_id)
            experiments = self._experiments(conn, project_id)
            reviews = self._reviews(conn, project_id)
        return {**project, "assets": assets, "runs": recover_interrupted_runs(self, runs),
                "experiments": experiments, "reviews": reviews}

    # ---- variants (creatives) and their annotations ----------------------------
    def _targets(self, conn, variant_id: str) -> list[dict]:
        rows = conn.execute(select(db.variant_targets).where(db.variant_targets.c.variant_id == variant_id)
                            .order_by(db.variant_targets.c.position)).mappings()
        return [{"id": r["target_id"], "label": r["label"], "role": r["role"], "priority": r["priority"],
                 "box": [r["x0"], r["y0"], r["x1"], r["y1"]]} for r in rows]

    def _asset_dict(self, conn, row) -> dict:
        return {"id": row["id"], "project_id": row["project_id"], "label": row["label"],
                "created_at": iso(row["created_at"]), "width": row["width"], "height": row["height"],
                "sha256": row["sha256"], "parent_id": row["parent_id"], "confirmed": row["confirmed"],
                "provenance": row["provenance"], "targets": self._targets(conn, row["id"])}

    def _assets(self, conn, project_id: str) -> list[dict]:
        rows = conn.execute(select(db.variants).where(db.variants.c.project_id == project_id)
                            .order_by(db.variants.c.created_at)).mappings().all()
        return [self._asset_dict(conn, r) for r in rows]

    def count_assets(self, project_id: str) -> int:
        with self.engine.connect() as conn:
            return len(conn.execute(select(db.variants.c.id).where(db.variants.c.project_id == project_id)).all())

    def asset(self, asset_id: str) -> dict:
        _check_id(asset_id)
        with self.engine.connect() as conn:
            row = conn.execute(select(db.variants).where(
                db.variants.c.id == asset_id, db.variants.c.workspace == self.workspace)).mappings().first()
            if row is None:
                raise FileNotFoundError("Creative not found.")
            return self._asset_dict(conn, row)

    def _write_targets(self, conn, variant_id: str, targets: list[dict]):
        conn.execute(delete(db.variant_targets).where(db.variant_targets.c.variant_id == variant_id))
        if targets:
            conn.execute(insert(db.variant_targets), [
                {"variant_id": variant_id, "target_id": t["id"], "position": i, "label": t["label"],
                 "role": t["role"], "priority": t.get("priority", 1),
                 "x0": t["box"][0], "y0": t["box"][1], "x1": t["box"][2], "y1": t["box"][3]}
                for i, t in enumerate(targets)])

    def create_asset(self, project_id: str, image_data: bytes, width: int, height: int, label: str,
                     provenance: dict, parent_id=None, targets=None, confirmed=False) -> dict:
        identity = new_id()
        with self.engine.begin() as conn:
            self._project_row(conn, project_id)
            # Bytes first: a record never points at an image that was not written.
            self.store.put(self.key("assets", identity, "image.png"), image_data, "image/png")
            conn.execute(insert(db.variants).values(
                id=identity, project_id=project_id, workspace=self.workspace, parent_id=parent_id,
                label=label[:100], width=width, height=height,
                sha256=hashlib.sha256(image_data).hexdigest(), confirmed=confirmed,
                provenance=provenance, created_at=now()))
            self._write_targets(conn, identity, targets or [])
        return self.asset(identity)

    def set_targets(self, asset_id: str, targets: list[dict], confirmed: bool) -> dict:
        self.asset(asset_id)
        with self.engine.begin() as conn:
            self._write_targets(conn, asset_id, targets)
            conn.execute(update(db.variants).where(db.variants.c.id == asset_id).values(confirmed=confirmed))
        return self.asset(asset_id)

    # ---- analysis runs ------------------------------------------------------
    def _run_dict(self, conn, row) -> dict:
        run = {"id": row["id"], "project_id": row["project_id"], "asset_id": row["variant_id"],
               "status": row["status"], "created_at": iso(row["created_at"]),
               "completed_at": iso(row["completed_at"]), "input_sha256": row["input_sha256"],
               "width": row["width"], "height": row["height"], "targets": row["targets"]}
        if row["error"]:
            run["error"] = row["error"]
        if row["status"] == "completed":
            scores = conn.execute(select(db.target_scores).where(db.target_scores.c.run_id == row["id"])).mappings()
            by_id = {s["target_id"]: s for s in scores}
            measured = []
            for target in row["targets"]:  # snapshot order
                s = by_id.get(target["id"])
                if s is not None:
                    measured.append({**target, "weight": s["weight"], "attention_share": s["attention_share"],
                                     "area_share": s["area_share"], "relative_attention": s["relative_attention"]})
            run.update(model=row["model"], cached=row["cached"], seconds=row["seconds"],
                       competing_regions=row["competing_regions"], campaign=row["campaign"],
                       metrics={"targets": measured, **(row["totals"] or {})},
                       interpretation="Model-predicted fixation probabilities, not measured attention, clicks, or sales.")
        return run

    def _runs(self, conn, project_id: str) -> list[dict]:
        rows = conn.execute(select(db.analysis_runs).where(db.analysis_runs.c.project_id == project_id)
                            .order_by(db.analysis_runs.c.created_at.desc())).mappings().all()
        return [self._run_dict(conn, r) for r in rows]

    def run(self, run_id: str) -> dict:
        _check_id(run_id)
        with self.engine.connect() as conn:
            row = conn.execute(select(db.analysis_runs).where(
                db.analysis_runs.c.id == run_id, db.analysis_runs.c.workspace == self.workspace)).mappings().first()
            if row is None:
                raise FileNotFoundError("Analysis not found.")
            return self._run_dict(conn, row)

    def start_run(self, asset: dict) -> dict:
        identity = new_id()
        with self.engine.begin() as conn:
            conn.execute(insert(db.analysis_runs).values(
                id=identity, project_id=asset["project_id"], variant_id=asset["id"], workspace=self.workspace,
                status="running", input_sha256=asset["sha256"], width=asset["width"], height=asset["height"],
                targets=asset["targets"], created_at=now()))
        return self.run(identity)

    def complete_run(self, run_id: str, *, metrics: dict, campaign: dict, model: dict, cached: bool,
                     seconds: float, competing_regions: list[dict]) -> dict:
        weights = {t["id"]: t["weight"] for t in campaign["targets"]}
        with self.engine.begin() as conn:
            conn.execute(insert(db.target_scores), [
                {"run_id": run_id, "target_id": t["id"], "label": t["label"], "role": t["role"],
                 "priority": t.get("priority", 1), "weight": weights[t["id"]],
                 "attention_share": t["attention_share"], "area_share": t["area_share"],
                 "relative_attention": t["relative_attention"]} for t in metrics["targets"]])
            conn.execute(update(db.analysis_runs).where(db.analysis_runs.c.id == run_id).values(
                status="completed", completed_at=now(), model=model, cached=cached, seconds=seconds,
                campaign=campaign, competing_regions=competing_regions,
                totals={k: v for k, v in metrics.items() if k != "targets"}))
        return self.run(run_id)

    def fail_run(self, run_id: str, error: str, at: datetime | None = None):
        with self.engine.begin() as conn:
            conn.execute(update(db.analysis_runs).where(db.analysis_runs.c.id == run_id).values(
                status="failed", error=error, completed_at=at or now()))

    # ---- experiments --------------------------------------------------------
    def _experiment_dict(self, row) -> dict:
        return {"id": row["id"], "project_id": row["project_id"], "source_asset_id": row["source_variant_id"],
                "revised_asset_id": row["revised_variant_id"], "before_run_id": row["before_run_id"],
                "after_run_id": row["after_run_id"], "origin": row["origin"], "review_id": row["review_id"],
                "hypothesis": row["hypothesis"], "adjustment": row["adjustment"], "status": row["status"],
                "result": row["result"], "error": row["error"], "created_at": iso(row["created_at"])}

    def _experiments(self, conn, project_id: str) -> list[dict]:
        rows = conn.execute(select(db.experiments).where(db.experiments.c.project_id == project_id)
                            .order_by(db.experiments.c.created_at.desc())).mappings().all()
        return [self._experiment_dict(r) for r in rows]

    def create_experiment(self, source: dict, adjustment: dict, hypothesis: str | None,
                          origin: str, review_id: str | None) -> dict:
        identity = new_id()
        with self.engine.begin() as conn:
            conn.execute(insert(db.experiments).values(
                id=identity, project_id=source["project_id"], workspace=self.workspace,
                source_variant_id=source["id"], origin=origin, review_id=review_id,
                hypothesis=hypothesis, adjustment=adjustment, status="running", created_at=now()))
        return self.experiment(identity)

    def update_experiment(self, experiment_id: str, **values) -> dict:
        mapping = {"revised_asset_id": "revised_variant_id"}
        with self.engine.begin() as conn:
            conn.execute(update(db.experiments).where(db.experiments.c.id == experiment_id).values(
                **{mapping.get(k, k): v for k, v in values.items()}))
        return self.experiment(experiment_id)

    def experiment(self, experiment_id: str) -> dict:
        _check_id(experiment_id)
        with self.engine.connect() as conn:
            row = conn.execute(select(db.experiments).where(
                db.experiments.c.id == experiment_id, db.experiments.c.workspace == self.workspace)).mappings().first()
            if row is None:
                raise FileNotFoundError("Experiment not found.")
            return self._experiment_dict(row)

    # ---- model reviews --------------------------------------------------------
    def _reviews(self, conn, project_id: str) -> list[dict]:
        rows = conn.execute(select(db.reviews).where(db.reviews.c.project_id == project_id)
                            .order_by(db.reviews.c.created_at.desc())).mappings().all()
        return [{"id": r["id"], "run_id": r["run_id"], "model": r["model"], "brief": r["brief"],
                 "created_at": iso(r["created_at"])} for r in rows]

    def save_review(self, run: dict, model: str, brief: dict) -> dict:
        identity = new_id()
        with self.engine.begin() as conn:
            conn.execute(insert(db.reviews).values(
                id=identity, project_id=run["project_id"], run_id=run["id"], workspace=self.workspace,
                model=model, brief=brief, created_at=now()))
        return {"id": identity, "run_id": run["id"], "model": model, "brief": brief, "created_at": iso(now())}

    def review(self, review_id: str) -> dict:
        _check_id(review_id)
        with self.engine.connect() as conn:
            row = conn.execute(select(db.reviews).where(
                db.reviews.c.id == review_id, db.reviews.c.workspace == self.workspace)).mappings().first()
            if row is None:
                raise FileNotFoundError("Review not found.")
            return {"id": row["id"], "run_id": row["run_id"], "model": row["model"], "brief": row["brief"],
                    "created_at": iso(row["created_at"])}
