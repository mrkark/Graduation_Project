# Dedicated AI Kata Analyzer container inside the Bunkai Explorer stack.
# Reuses the Python AI base image of the project (MediaPipe 0.10.21, OpenCV,
# NumPy < 2, FastAPI, Uvicorn). If the base image is not built locally, run
# `docker compose build mocap-studio kata-ai` or use Dockerfile.standalone.
FROM bunkai-explorer-mocap-studio:latest

WORKDIR /app

COPY app ./app
COPY main.py ./main.py
COPY models ./models

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    KATA_MODELS_DIR=/app/models

EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=5 \
    CMD curl -fsS http://localhost:8000/ai-kata/health || exit 1

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
