# ============================================================
# Dockerfile: MCP_Tourism (LLaMA4 + Memori + Neo4j + Cloudflare)
# ============================================================
FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1
ENV PATH="/usr/local/bin:${PATH}"

WORKDIR /app

# Copy requirements trước để tận dụng cache
COPY requirements.txt .

# 🚀 Cài dependency hệ thống + pip trong 1 layer để tiết kiệm dung lượng
RUN set -eux; \
    buildDeps='build-essential'; \
    apt-get update; \
    apt-get install -y --no-install-recommends ${buildDeps} libpq-dev git curl ca-certificates; \
    python -m pip install --no-cache-dir --upgrade pip setuptools wheel; \
    echo "📦 Installing dependencies..."; \
    pip install --no-cache-dir -r requirements.txt; \
    apt-get purge -y --auto-remove ${buildDeps}; \
    rm -rf /var/lib/apt/lists/* /tmp/* /var/tmp/*

# Copy source code
COPY . .

# Expose cổng 8000
EXPOSE 8000

# HEALTHCHECK tự động restart nếu server lỗi
HEALTHCHECK --interval=30m --timeout=5s --retries=3 \
    CMD curl -f http://localhost:8000/docs || exit 1

ENTRYPOINT ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
