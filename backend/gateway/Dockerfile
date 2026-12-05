# Build from the repo root, because the image also contains the frontend build:
#   docker build -f backend/gateway/Dockerfile -t gateway .

# Stage 1: build the React frontend
FROM node:20-slim AS frontend
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# Stage 2: the gateway, serving the build from /app/frontend_dist
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 FRONTEND_DIST=/app/frontend_dist
# uvicorn runs on uvloop, which does name lookups on libuv's thread pool (4 threads by default). A lookup for a
# stopped container takes ~8 s to fail and holds a thread meanwhile; more threads keep other lookups moving.
ENV UV_THREADPOOL_SIZE=32
WORKDIR /app
COPY backend/gateway/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/gateway/app ./app
COPY --from=frontend /frontend/dist ./frontend_dist
EXPOSE 8000
# python:3.12-slim has no curl
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health', timeout=2)"
CMD ["uvicorn", "app.main:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
