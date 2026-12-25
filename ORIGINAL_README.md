# ResearchOS

A modern AI-powered research automation platform combining:

- FastAPI
- Next.js
- PostgreSQL
- pgvector
- Neo4j
- Redis
- Celery
- LangChain
- Multi-provider LLM support

---

## Features

### Authentication & Security
- **Authentication**: JWT-based authentication
- **Refresh Tokens**: Secure session management
- **HttpOnly Cookies**: Prevents XSS token theft
- **JWT Rotation**: Secure lifecycle management
- **RBAC**: Role-Based Access Control
- **Project Isolation**: Strict multi-tenant data separation
- **IDOR Prevention**: Guards against Insecure Direct Object References
- **Prompt Injection Protection**: Safe separation of system, context, and user inputs

### Core Functionality
- **Background Pipelines**: Async processing via Celery
- **Literature Review**: Automated document synthesis
- **Knowledge Graph**: Entity extraction and visualization (Neo4j)
- **RAG**: Retrieval-Augmented Generation using pgvector
- **Evidence Retrieval**: Traceable citation linking
- **Plugin Architecture**: Extensible tool integrations
- **Multi-LLM Support**: Seamless switching between OpenAI, Gemini, Anthropic
- **Project-scoped Retrieval**: Isolated context boundaries

### Architecture & Operations
- **Docker**: Containerized deployments
- **REST API**: Robust backend interfaces
- **WebSocket Jobs**: Real-time pipeline monitoring
- **Celery Workers**: Distributed task execution
- **AI Pipeline Monitoring**: Real-time observability

---

## Architecture

```mermaid
graph TD
    Client[Next.js Frontend] --> FastAPI
    FastAPI --> Redis[(Redis)]
    FastAPI --> CeleryWorker
    CeleryWorker --> Redis
    FastAPI --> Postgres[(Postgres + pgvector)]
    CeleryWorker --> Postgres
    CeleryWorker --> Neo4j[(Neo4j)]
    CeleryWorker --> MinIO[(MinIO)]
    FastAPI --> LLMProviders[LLM Providers]
    CeleryWorker --> LLMProviders
```

---

## Tech Stack

- **Backend**: Python 3.11, FastAPI, SQLAlchemy, Alembic, Pydantic
- **Frontend**: TypeScript, Next.js 16, React, Tailwind CSS, Lucide
- **Database**: PostgreSQL (pgvector), Redis, Neo4j, MinIO
- **Infrastructure**: Docker, Docker Compose
- **AI**: LangChain, OpenAI/Anthropic/Gemini APIs
- **DevOps**: GitHub Actions (planned)
- **Testing**: Pytest, Pytest-Asyncio
- **Documentation**: Swagger/OpenAPI, Markdown

---

## Folder Structure

```text
ResearchOS/
├── web/                  # Next.js Frontend
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── next.config.ts
├── scripts/
│   └── api_server/       # FastAPI Backend
│       ├── src/
│       ├── tests/
│       ├── alembic/
│       ├── pyproject.toml
│       └── requirements.txt
├── docker-compose.yml    # Local Infrastructure
├── .env.example          # Environment Template
└── README.md
```

---

## Installation

### Environment Setup
1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Populate the `.env` file with your secure credentials and API keys.

### Infrastructure
```bash
docker compose up -d
```
Starts PostgreSQL, Redis, Neo4j, and MinIO.

### Backend
```bash
cd scripts/api_server
uv pip install -r requirements.txt
alembic upgrade head
python -m uvicorn researchos.api.app:app --reload
```

### Frontend
```bash
cd web
npm install
npm run dev
```

---

## Environment Variables

The `.env.example` file contains all required configurations:

- `NEXT_PUBLIC_API_URL`: Backend REST URL (e.g., http://localhost:8000)
- `DATABASE_URL`: PostgreSQL connection string (requires asyncpg)
- `REDIS_URL`: Redis broker URL for Celery and WebSockets
- `SECRET_KEY`: Cryptographic key for JWT signing
- `JWT_ALGORITHM`: Signing algorithm (default HS256)
- `DEFAULT_PROVIDER`: Primary LLM (openai, gemini, anthropic)
- `OPENAI_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`: Model provider keys
- `NEO4J_URI`, `MINIO_ENDPOINT`: Graph and Object storage URIs

---

## Running

### Docker Compose
To run the entire stack:
```bash
docker compose up --build
```

### Workers
To start the Celery worker locally:
```bash
cd scripts/api_server
celery -A researchos.api.worker.celery_app worker --loglevel=info
```

---

## API Overview

- **Authentication**: `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/me`
- **Projects**: `/projects` (CRUD operations)
- **Jobs**: `/projects/{project_id}/jobs/run`, `/projects/{project_id}/jobs/ws/{job_id}`
- **Graph**: `/projects/{project_id}/graph/`
- **Plugins**: `/projects/{project_id}/plugins/`
- **RAG**: `/projects/{project_id}/query/`
- **Health**: `/health`, `/health/ready`

---

## Security

ResearchOS employs a defense-in-depth security architecture:

- **RBAC**: Strict role enforcement across all endpoints.
- **Refresh Tokens & HttpOnly Cookies**: Secures JWT lifecycle against XSS and token exfiltration.
- **Project Isolation & IDOR Prevention**: Hard boundary enforcement at the database and router levels.
- **JWT Rotation**: Tokens expire frequently and are seamlessly rotated.
- **Prompt Injection Protection**: Strict separation of System Prompts, Retrieved Context, and User Queries within the `PromptBuilder`.

---

## Screenshots

*(UI Screenshots Placeholder)*

---

## Roadmap

### Current
- [x] JWT Authentication & RBAC
- [x] Project Scoping & Isolation
- [x] Core Backend REST Architecture

### Upcoming
- [ ] Complete pgvector Database Schema Migrations
- [ ] Connect RAG Pipeline to real PG database
- [ ] Fully wire Knowledge Graph extraction

### Future
- [ ] Multi-tenant SaaS deployments
- [ ] Advanced Agentic Workflows

---

## Current Limitations

- **RAG still under implementation**: The vector search currently uses a mock layout while infrastructure is finalized.
- **Graph partially implemented**: Endpoints are defined but Neo4j integration is pending.
- **Plugins incomplete**: Dynamic plugin loading is stubbed out.
- **Sandbox prevented E2E verification**: Full CI/CD execution is currently blocked by sandbox port and DNS restrictions.
- **Docker validation blocked by environment**: Cannot natively boot Docker containers in the isolated dev environment.

---

## License

MIT License. See [LICENSE](LICENSE) for details.
