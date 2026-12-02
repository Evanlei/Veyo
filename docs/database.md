# Storage

Veyo stores records in PostgreSQL and binary files in an object store.
See [decision 0008](decisions/0008-postgresql-campaign-experiments.md).

- `VEYO_DATABASE_URL` selects the database. The default matches `docker compose up -d db`:
  `postgresql+psycopg://veyo:veyo-local-only@127.0.0.1:5432/veyo`.
- Tables are created at startup: `projects`, `campaign_priorities`, `variants`,
  `variant_targets`, `analysis_runs`, `target_scores`, `experiments`, `reviews`.
- Images and probability maps live under `VEYO_STORAGE_DIR` (default `storage/`), or in
  the private GCS bucket named by `VEYO_GCS_BUCKET`.

Compose keeps data in the `veyo_postgres` and `creative_files` volumes. Back up both, plus
your workspace key from Settings, which is deliberately absent from exports.

The older `veyo_postgres_data` volume from decision 0005 is not used or removed by Veyo.
