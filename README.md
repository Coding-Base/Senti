# Sentimentri MVP

Sentimentri is a data-led influencer campaign management platform that puts audience sentiment at the center of every campaign decision.

This is a monorepo consisting of:
- `backend/`: Django project implementing REST API, VADER-first sentiment analyzer, and Celery task processing.
- `frontend/`: Next.js application using Tailwind CSS v4, TypeScript, Zustand, and TanStack React Query.

---

## Project Structure

```
sentimentri/
├── backend/            # Django (Python) REST API & Celery Workers
├── frontend/           # Next.js (TypeScript) Web App
├── docker-compose.yml  # Docker orchestration
├── .env.example        # Environment variables template
└── Makefile            # CLI helpers
```

---

## Setup & Running Locally

### Prerequisites
- Docker & Docker Compose
- Node.js v22+
- Python 3.12+ (with `uv` installed)

---

## Method A: Running with Docker Compose (Recommended)

This is the simplest way to run the entire stack (Database, Redis, API, Celery worker/beat, and Frontend) with full network isolation:

1. **Configure Environment**:
   Copy `.env.example` to `.env` and fill in your Apify and SocialData API tokens:
   ```bash
   cp .env.example .env
   ```

2. **Build and Start Container Services**:
   ```bash
   make build
   make up
   ```

3. **Run Database Migrations**:
   Executes migrations inside the internal docker container network:
   ```bash
   make backend-migrate
   ```

4. **Create a Superuser**:
   Create your Django admin account:
   ```bash
   make backend-superuser
   ```

5. **Access Application**:
   - Frontend: `http://localhost:3000`
   - Backend API & Admin panel: `http://localhost:8000`

6. **View Logs**:
   ```bash
   make logs
   ```

---

## Method B: Running Services Locally (Host Machine Dev)

If you prefer to run Django directly in your local terminal environment while using PostgreSQL and Redis from Docker:

### 1. Start the Docker Infrastructure
Make sure ONLY the database and cache services are up:
```bash
docker-compose up -d db redis
```

### 2. Configure & Run Backend Locally
Inside the `backend/` folder:

1. **Initialize Virtual Environment & Install Dependencies**:
   ```bash
   uv venv
   source .venv/bin/activate
   uv pip install -r requirements/base.txt
   ```

2. **Run Migrations (Directing to host-forwarded database port `5433`)**:
   Because Docker maps PostgreSQL port `5432` internally to `5433` on your host machine to prevent port collisions, pass the host database URL:
   ```bash
   DATABASE_URL=postgres://sentimentri:sentimentri_pass@127.0.0.1:5433/sentimentri_db python manage.py migrate
   ```

3. **Start Django Development Server**:
   ```bash
   DATABASE_URL=postgres://sentimentri:sentimentri_pass@127.0.0.1:5433/sentimentri_db REDIS_URL=redis://127.0.0.1:6379/0 python manage.py runserver
   ```

### 3. Configure & Run Frontend Locally
Inside the `frontend/` folder:

1. **Install Frontend Modules**:
   ```bash
   npm install
   ```

2. **Start Next.js Development Server**:
   ```bash
   npm run dev
   ```
   The site will be available at `http://localhost:3000` communicating with the backend at `http://localhost:8000`.

---

## Testing
- **Backend Tests**: `make backend-test`
- **Frontend Tests**: `make frontend-test`
