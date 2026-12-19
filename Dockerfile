# syntax=docker/dockerfile:1
# --- Étape 1 : front React/Vite ---
FROM node:22-slim AS web
RUN corepack enable
WORKDIR /web
COPY web/package.json web/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY web/ ./
RUN pnpm build

# --- Étape 2 : API Python (uv) ---
FROM python:3.13-slim
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy PYTHONUNBUFFERED=1
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev
COPY . .
COPY --from=web /web/dist ./web/dist
# Socle DuckDB + détecteurs exécutés à la fabrication de l image : démarrage immédiat
RUN mkdir -p var && uv run --no-dev python -m radar.registre.execution
ENV PORT=8000
EXPOSE 8000
CMD ["sh", "-c", "uv run --no-dev uvicorn radar.api.app:app --host 0.0.0.0 --port ${PORT:-8000}"]
