"""PostgreSQL schema for campaigns, per-variant annotations, analyses, and experiments.

Images, probability maps, and rendered heatmaps stay in the object store (local files or
GCS). Everything a reviewer queries — which variant, which targets, which campaign
priorities, which measured result — lives in relational tables.
"""
from __future__ import annotations

from sqlalchemy import (JSON, Boolean, Column, DateTime, Float, ForeignKey, Index, Integer,
                        MetaData, String, Table, Text, create_engine, event)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.engine import Engine

Json = JSON().with_variant(JSONB(), "postgresql")
metadata = MetaData()

projects = Table(
    "projects", metadata,
    Column("id", String(32), primary_key=True),
    Column("workspace", String(64), nullable=False, index=True),
    Column("name", String(100), nullable=False),
    Column("brand", String(80)),
    Column("objective", String(20), nullable=False, default="awareness"),
    Column("archived", Boolean, nullable=False, default=False),
    Column("source", Json),  # sample provenance and licence, when created from an example
    Column("created_at", DateTime(timezone=True), nullable=False),
)

# One weight per element role. Target weight = role weight x the target's own priority.
campaign_priorities = Table(
    "campaign_priorities", metadata,
    Column("project_id", String(32), ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True),
    Column("role", String(20), primary_key=True),
    Column("weight", Integer, nullable=False),
)

variants = Table(
    "variants", metadata,
    Column("id", String(32), primary_key=True),
    Column("project_id", String(32), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False),
    Column("workspace", String(64), nullable=False),
    Column("parent_id", String(32), ForeignKey("variants.id", ondelete="SET NULL")),
    Column("label", String(100), nullable=False),
    Column("width", Integer, nullable=False),
    Column("height", Integer, nullable=False),
    Column("sha256", String(64), nullable=False),
    Column("confirmed", Boolean, nullable=False, default=False),
    Column("provenance", Json, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Index("variants_project_idx", "project_id", "created_at"),
)

variant_targets = Table(
    "variant_targets", metadata,
    Column("variant_id", String(32), ForeignKey("variants.id", ondelete="CASCADE"), primary_key=True),
    Column("target_id", String(64), primary_key=True),
    Column("position", Integer, nullable=False),
    Column("label", String(80), nullable=False),
    Column("role", String(20), nullable=False),
    Column("priority", Integer, nullable=False),
    Column("x0", Integer, nullable=False),
    Column("y0", Integer, nullable=False),
    Column("x1", Integer, nullable=False),
    Column("y1", Integer, nullable=False),
)

analysis_runs = Table(
    "analysis_runs", metadata,
    Column("id", String(32), primary_key=True),
    Column("project_id", String(32), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False),
    Column("variant_id", String(32), ForeignKey("variants.id", ondelete="CASCADE"), nullable=False),
    Column("workspace", String(64), nullable=False),
    Column("status", String(12), nullable=False),
    Column("input_sha256", String(64), nullable=False),
    Column("width", Integer, nullable=False),
    Column("height", Integer, nullable=False),
    Column("targets", Json, nullable=False),          # immutable snapshot of the annotations
    Column("model", Json),
    Column("cached", Boolean),
    Column("seconds", Float),
    Column("totals", Json),                           # union attention / area shares
    Column("campaign", Json),                         # priority-weighted campaign score
    Column("competing_regions", Json),
    Column("error", Text),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("completed_at", DateTime(timezone=True)),
    Index("runs_project_idx", "project_id", "created_at"),
)

target_scores = Table(
    "target_scores", metadata,
    Column("run_id", String(32), ForeignKey("analysis_runs.id", ondelete="CASCADE"), primary_key=True),
    Column("target_id", String(64), primary_key=True),
    Column("label", String(80), nullable=False),
    Column("role", String(20), nullable=False),
    Column("priority", Integer, nullable=False),
    Column("weight", Integer, nullable=False),
    Column("attention_share", Float, nullable=False),
    Column("area_share", Float, nullable=False),
    Column("relative_attention", Float, nullable=False),
)

experiments = Table(
    "experiments", metadata,
    Column("id", String(32), primary_key=True),
    Column("project_id", String(32), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False),
    Column("workspace", String(64), nullable=False),
    Column("source_variant_id", String(32), ForeignKey("variants.id", ondelete="CASCADE"), nullable=False),
    Column("revised_variant_id", String(32), ForeignKey("variants.id", ondelete="SET NULL")),
    Column("before_run_id", String(32), ForeignKey("analysis_runs.id", ondelete="SET NULL")),
    Column("after_run_id", String(32), ForeignKey("analysis_runs.id", ondelete="SET NULL")),
    Column("origin", String(12), nullable=False),     # manual | review
    Column("review_id", String(32)),
    Column("hypothesis", Text),
    Column("adjustment", Json, nullable=False),
    Column("status", String(12), nullable=False),
    Column("result", Json),
    Column("error", Text),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Index("experiments_project_idx", "project_id", "created_at"),
)

reviews = Table(
    "reviews", metadata,
    Column("id", String(32), primary_key=True),
    Column("project_id", String(32), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False),
    Column("run_id", String(32), ForeignKey("analysis_runs.id", ondelete="CASCADE"), nullable=False),
    Column("workspace", String(64), nullable=False),
    Column("model", String(80), nullable=False),
    Column("brief", Json, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
)


def connect(url: str) -> Engine:
    """Create the engine and ensure the schema exists (idempotent)."""
    if url.startswith("sqlite"):
        from sqlalchemy.pool import StaticPool
        engine = create_engine(url, connect_args={"check_same_thread": False}, poolclass=StaticPool)

        @event.listens_for(engine, "connect")
        def _fk(dbapi_connection, _record):  # SQLite only enforces cascades when asked.
            dbapi_connection.execute("PRAGMA foreign_keys=ON")
    else:
        engine = create_engine(url, pool_pre_ping=True, pool_size=5, max_overflow=5)
    metadata.create_all(engine)
    return engine
