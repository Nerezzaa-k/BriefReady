FROM python:3.12-slim-bookworm AS assets
WORKDIR /build
COPY docs/BriefReady-kit.zip .
RUN python -m zipfile -e BriefReady-kit.zip . && test -s web/out/index.html && test -s web/out/demo.html

FROM python:3.12-slim-bookworm
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 TOKENIZERS_PARALLELISM=false
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core fonts-noto-core libgomp1 ca-certificates \
    && rm -rf /var/lib/apt/lists/* && useradd --create-home briefready
COPY api/requirements.txt api/requirements.txt
RUN pip install --no-cache-dir -r api/requirements.txt "psycopg[binary]>=3.2,<4"
COPY api/setup_semantic.py api/
RUN python api/setup_semantic.py || python api/setup_semantic.py || echo "Model unavailable. Using local rules."
COPY api/*.py api/
COPY server.py .
COPY --from=assets /build/web/out web/out
USER briefready
EXPOSE 10000
CMD ["sh","-c","exec python -m uvicorn server:app --host 0.0.0.0 --port ${PORT:-10000} --workers 1 --no-access-log"]
