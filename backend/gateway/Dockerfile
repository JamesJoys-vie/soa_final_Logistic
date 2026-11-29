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
