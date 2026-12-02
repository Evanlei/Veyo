# 0008 — PostgreSQL campaigns, experiments, and a LangChain review chain

Date: 2026-12-01. Supersedes the record storage in decision 0006; image storage is unchanged.

## Storage

Records move from per-object JSON files to PostgreSQL 18 (`backend/veyo/db.py`):
`projects`, `campaign_priorities`, `variants`, `variant_targets`, `analysis_runs`,
`target_scores`, `experiments`, and `reviews`. Every row carries or joins to the
workspace digest, and every query filters by it. Image bytes, probability maps, and
rendered heatmaps stay in the object store (local files or GCS) because they are large,
immutable, and never queried.

Runs snapshot their targets and campaign plan. Per-target scores are rows, so
"which variants gave the logo more attention under an awareness plan" is a SQL query
rather than a scan of JSON files. The schema is created with `metadata.create_all` at
startup; there are no migrations yet because no deployed data predates it.

Tests run on in-memory SQLite by default and on PostgreSQL in CI
(`VEYO_TEST_DATABASE_URL`). JSON columns use JSONB on PostgreSQL.

## Campaign priorities

An objective sets a weight per role (awareness: logo 3, headline 2, product 2; consideration:
product 3; conversion: call to action 3). Target weight = role weight × target priority.
A run's campaign score reports the weighted attention share, the weighted lift
(weighted attention ÷ weighted area), and whether the top-weighted target is also the
attention leader. It describes one model's prediction against a stated plan.

## Experiments

An experiment applies one bounded adjustment inside one target, reuses a matching
baseline analysis when one exists, analyzes the revision, and stores per-target and
campaign deltas. Failed and losing experiments are kept.

## Review chain

`backend/veyo/reviewer.py` is a LangChain pipeline (message builder → `ChatAnthropic` →
`PydanticOutputParser`). It sends the creative and its measured numbers to Claude
(`claude-opus-5-5` by default) and keeps only suggestions Veyo can run: a known target and
adjustment values clamped to the schema bounds. It uses an output parser rather than
forced tool calling, which current Claude models reject. Without `ANTHROPIC_API_KEY` the
endpoint returns 503 and the UI explains the feature is off; no brief is ever invented.

## Examples

The fictional sample ads are replaced by real ones: public-domain Nike (1986) and
Coca-Cola (1922, c. 1940) print ads from Wikimedia Commons, committed; and Nike's 2025
"Why Do It?" stills, which are press assets and are downloaded by
`scripts/fetch_samples.py` rather than redistributed.
