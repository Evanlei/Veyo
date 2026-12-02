<h1 align="center">Veyo</h1>

<p align="center"><b>Ad creative analysis: predict attention, score it against the campaign plan, and measure every edit.</b><br>
Mark the product, headline, logo, or call to action. Veyo runs DeepGaze IIE over the creative, scores the elements the campaign prioritizes, and tests controlled adjustments against the original.</p>

<p align="center">
  <img src="docs/media/attention.gif" width="760" alt="Real Nike and Coca-Cola print ads beside their DeepGaze IIE attention maps">
</p>

<p align="center">
  <a href="#how-it-works">How it works</a> ·
  <a href="#what-the-model-sees">Examples</a> ·
  <a href="#system-design">System design</a> ·
  <a href="#run-it">Run it</a>
</p>

**Stack:** React · FastAPI · PyTorch · DeepGaze IIE · LangChain · PostgreSQL

## How it works

1. **Mark the important elements.** Upload a PNG or JPEG, or open a real Nike or Coca-Cola ad, and draw up to eight named targets. Each variant keeps its own annotations in PostgreSQL.
2. **Set the campaign plan.** An objective — awareness, consideration, or conversion — sets a weight per element role. A target's weight is its role weight × its own priority (1–3).
3. **Run the model.** [DeepGaze IIE](https://github.com/matthias-k/DeepGaze) produces a fixation probability map on the creative's own pixel grid. Veyo reports each target's attention share, area share, and their ratio, plus a campaign score: priority-weighted share, priority lift, and whether the plan's top target actually leads.
4. **Run controlled experiments.** Adjust brightness, contrast, saturation, or sharpness inside one target. Veyo analyzes the original and the revision with the same model and plan, and stores the per-element and campaign-level changes — wins and losses alike.
5. **Ask for a review (optional).** A LangChain chain sends the ad and its numbers to Claude, which proposes up to three experiments inside those bounds. One click runs a suggestion; DeepGaze measures whether it worked.

## What the model sees

<p align="center"><img src="docs/media/examples.png" width="1000" alt="Public-domain Nike and Coca-Cola ads with target outlines, real heatmaps, and per-element attention metrics"></p>

These are real print ads in the public domain. Heatmaps come from actual CPU inference, with the same preprocessing and scoring code the app uses.

- **Nike, 1986: the headline outperforms the shoe per pixel.** The Windrunner fills **41.5%** of the page but receives **22.9%** of predicted attention (0.55×). “Affordable Sweat.” covers **2.1%** and receives **19.5%** — **9.22×** the image average per pixel.
- **Coca-Cola, c. 1940: the bottle is the ad.** It covers **29.4%** of the poster and takes **70.2%** of predicted attention; the script logo inside it reaches **5.44×**.
- **Coca-Cola, 1922: the logo leads, the product barely registers.** The script takes **21.6%**, while the bottle in the bear's paw gets **2.5%** — almost exactly its area (0.97×).

The app also ships Nike's 2025 “Why Do It?” campaign stills as examples. They are Nike press assets, so `scripts/fetch_samples.py` downloads them locally instead of committing them; no README figure is built from them. Exact measurements and model identity are saved in [`docs/media/measurements.json`](docs/media/measurements.json).

## One edit, measured

<p align="center"><img src="docs/media/before-after.png" width="1000" alt="Nike 1986 ad before and after brightening the Nike Air logo, with both heatmaps and the per-element changes"></p>

This experiment raises brightness and contrast to **1.30× inside the Nike Air logo** only — **0.46%** of pixels change, and everything outside the box stays identical. The logo gains **+0.16 pp** of predicted attention (1.80% → 1.96%); the shoe, headline, and body copy each lose a few hundredths of a point. That is a measured tradeoff, not a recommendation: Veyo keeps the original, the revision, the settings, both analyses, and the result.

## What the numbers mean

- **Attention share** is predicted fixation probability inside a target. It is not a percentage of viewers or a click-through rate.
- **Relative attention** divides attention share by area share. **1×** is the image average per pixel.
- **Priority share** is the campaign-weighted mean of target attention shares. **Priority lift** is weighted attention ÷ weighted area: above 1× means the plan's priorities get more than their pixel share.
- **Comparison changes** are percentage points, not percent improvement. Elements are matched by label and role.

There is no single “better ad” score. These results do not establish human attention, gaze order, brand recall, conversions, or sales. Inference failures are reported, never replaced with a fabricated heatmap.

## System design

```mermaid
flowchart LR
    Browser["React UI<br/>Targets / plan / experiments"]

    subgraph App["FastAPI container · port 8080"]
        HTTP["FastAPI<br/>UI files + /api"]
        Analysis["Analysis + campaign scoring"]
        Engine["DeepGaze IIE<br/>PyTorch, CPU"]
        Experiments["Controlled experiments"]
        Review["LangChain review chain"]
    end

    DB[("PostgreSQL<br/>campaigns · variants · annotations<br/>priorities · runs · scores · experiments")]
    Files[("Object store<br/>PNG / NumPy maps")]
    Claude["Claude API"]

    Browser <-->|"Same origin"| HTTP
    HTTP --> Analysis --> Engine
    HTTP --> Experiments --> Analysis
    HTTP --> Review --> Claude
    Analysis <--> DB
    Experiments <--> DB
    Review <--> DB
    Analysis <--> Files

    classDef interface fill:#eff4ff,stroke:#2563eb,color:#18181b;
    classDef processing fill:#fafafa,stroke:#71717a,color:#18181b;
    classDef storage fill:#f4f4f5,stroke:#52525b,color:#18181b;
    class Browser,HTTP interface;
    class Analysis,Engine,Experiments,Review,Claude processing;
    class DB,Files storage;
    style App fill:#fafafa,stroke:#a1a1aa,color:#18181b;
```

| Component | Responsibility |
| --- | --- |
| [Interface](frontend/src/) | React 19, Tailwind 4, Motion. Campaign library, target drawing, layered heatmaps, campaign plan, experiments, review, comparison. |
| [Schema](backend/veyo/db.py) | PostgreSQL tables for projects, `campaign_priorities`, `variants`, `variant_targets`, `analysis_runs`, `target_scores`, `experiments`, and `reviews`. |
| [Campaign scoring](backend/veyo/campaign.py) | Objective presets, role × priority weights, priority share, priority lift, and plan/attention alignment. |
| [Inference engine](backend/veyo/engine.py) | One real DeepGaze IIE model, loaded lazily and reused. Concurrent inference gets a retryable busy response. |
| [Analysis](backend/veyo/analysis.py) | Validated prediction cache, metrics, overlays, competing regions, and immutable target and plan snapshots per run. |
| [Experiments](backend/veyo/experiments.py) | Bounded single-target adjustments, baseline reuse, before/after analysis, and stored deltas. |
| [Review chain](backend/veyo/reviewer.py) | LangChain pipeline: image + metrics → Claude → Pydantic-parsed brief, clamped to runnable adjustments. |
| [Repository](backend/veyo/repository.py) | Workspace-scoped SQL access; every query filters by the hash of the browser's workspace key. |

Images and probability maps stay in the object store (local files, or Google Cloud Storage when deployed); everything queryable — which variant, which targets, which plan, which result — lives in PostgreSQL. Completed analyses keep the targets and plan they were scored with, so editing either never rewrites history.

## Run it

With Docker running, from the repository root:

```sh
docker compose up --build -d --wait
```

Open **[localhost:8000](http://127.0.0.1:8000)**. Compose starts PostgreSQL 18 and the app; the build downloads the model weights and the Nike press stills. Allow roughly 2 GB of image storage and 8 GiB of RAM. To turn on creative review, export `ANTHROPIC_API_KEY` before `docker compose up`.

`docker compose down` keeps the `veyo_postgres` and `creative_files` volumes; `--volumes` deletes them. Back up your **workspace key from Settings** — it controls access and is not included in exports.

<details>
<summary><b>Local development without the app container</b></summary>

Use Python 3.12, Node 24 LTS, and Docker (for PostgreSQL):

```sh
docker compose up -d db --wait
python3.12 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements-web-lock.txt
backend/.venv/bin/python scripts/fetch_samples.py
npm ci
```

Then, in separate terminals:

```sh
npm run api   # http://127.0.0.1:8000
```

```sh
npm run dev   # http://127.0.0.1:5173, with /api forwarded to port 8000
```

[.env.example](.env.example) lists the settings, including `VEYO_DATABASE_URL`, `ANTHROPIC_API_KEY`, and `VEYO_REVIEW_MODEL` (default `claude-opus-5-5`).

</details>

## Tests

```sh
npm run build && npm test
(cd backend && .venv/bin/python -m unittest discover -s tests -v)
```

Backend tests use in-memory SQLite by default; set `VEYO_TEST_DATABASE_URL` to run them against PostgreSQL, as CI does. The review chain is tested with a fake LangChain chat model, so no API calls are made.

With the app running, exercise real inference, campaign scoring, a controlled experiment, upload, export, and workspace isolation:

```sh
backend/.venv/bin/python scripts/smoke_test.py http://127.0.0.1:8000
```

Rebuild the README figures from the public-domain ads with real inference (`--refresh` recomputes cached maps):

```sh
backend/.venv/bin/python scripts/make_readme.py
```

## Credits

Gaze predictions use [DeepGaze IIE](https://github.com/matthias-k/DeepGaze), by Linardos, Kümmerer, Press, and Bethge, with a uniform spatial prior. Example ads: Nike and Coca-Cola print ads from [Wikimedia Commons](frontend/public/samples/README.md) (public domain) and Nike's 2025 “Why Do It?” stills from the [Nike newsroom](https://about.nike.com/en/newsroom/releases/nike-why-do-it-campaign) (downloaded locally, not redistributed). Trademarks belong to their owners; Veyo is not affiliated with Nike or The Coca-Cola Company. Dependency notices are in [THIRD-PARTY.txt](frontend/public/licenses/THIRD-PARTY.txt).
