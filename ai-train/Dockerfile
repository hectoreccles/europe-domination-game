# Self-play and training on a rented machine: Node plays the games, Python (uv) trains.
# Build from the repository root:  docker build -f ai-train/Dockerfile -t fow-train .
FROM nvidia/cuda:12.8.0-runtime-ubuntu24.04

RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates gzip \
    && curl -fsSL https://deb.nodesource.com/setup_24.x | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/*
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /usr/local/bin/

WORKDIR /game
COPY package.json package-lock.json ./
RUN npm ci
COPY ai-train/pyproject.toml ai-train/uv.lock ai-train/.python-version* ai-train/README.md ai-train/
RUN cd ai-train && uv sync --frozen --no-install-project
COPY . .
RUN cd ai-train && uv sync --frozen

WORKDIR /game/ai-train
CMD ["uv", "run", "pytest", "-q"]
