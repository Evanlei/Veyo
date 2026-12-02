FROM node:24-bookworm-slim AS frontend
WORKDIR /build
COPY package.json package-lock.json ./
COPY frontend/package.json ./frontend/package.json
RUN npm ci --workspace frontend --include-workspace-root=false
COPY frontend ./frontend
RUN npm run build --workspace frontend

FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 \
    VEYO_STORAGE_DIR=/app/storage VEYO_THREADS=2
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app/backend
COPY backend/requirements-web-lock.txt ./
# Install CPU-only wheels first; the exact model environment accepts their local version suffix.
RUN python -m pip install 'torch==2.14.0' 'torchvision==0.29.0' --index-url https://download.pytorch.org/whl/cpu \
    && python -m pip install -r requirements-web-lock.txt
COPY backend/veyo ./veyo
COPY frontend/public/samples /app/frontend/public/samples
COPY scripts/fetch_samples.py /app/scripts/fetch_samples.py
# Nike press stills are fetched at build time, never committed; a failure leaves them unavailable.
RUN python /app/scripts/fetch_samples.py || true
# Bake public pretrained weights into the image. Cold requests never download models.
RUN python -c 'from veyo.inference import DeepGazePredictor; DeepGazePredictor()' \
    && mkdir -p /app/storage \
    && groupadd --gid 10001 veyo && useradd --uid 10001 --gid veyo --no-create-home veyo \
    && chown -R veyo:veyo /app
COPY --from=frontend --chown=veyo:veyo /build/frontend/dist /app/frontend/dist
USER veyo
EXPOSE 8080
CMD ["python", "-m", "uvicorn", "veyo.app:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "1"]
