# The Third Prescription — Backend

FastAPI + Pydantic v2 backend foundation for **The Third Prescription** informational medication-stack review prototype.

> **Safety notice:** Informational prototype only. Not a medical device or clinical decision system. Does not diagnose, prescribe, recommend medication changes, or replace qualified clinical judgment.

## Prerequisites

- Python 3.14+
- macOS / Linux shell

## Local Setup

1. Create and activate the virtual environment:

   ```zsh
   cd backend
   python3 -m venv .venv
   source .venv/bin/activate
   ```

2. Install pinned dependencies:

   ```zsh
   pip install --upgrade pip
   pip install -r requirements.txt
   ```

3. Create your local environment file from the template (never commit `.env`):

   ```zsh
   cp .env.example .env
   ```

## Running the Server

From `backend/` with `.venv` activated:

```zsh
uvicorn app.main:app --reload --port 8000
```

Verify the health endpoint:

```zsh
curl http://127.0.0.1:8000/health
```

API v1 router status is mounted at `http://127.0.0.1:8000/api/v1/status` and interactive OpenAPI docs at `http://127.0.0.1:8000/docs`.

## Running Tests & Linting

From `backend/` with `.venv` activated:

```zsh
pytest
ruff check .
```
