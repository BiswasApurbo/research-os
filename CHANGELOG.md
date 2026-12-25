# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [v0.1.0] - 2026-07-31

### Added
- Complete FastAPI backend architecture for AI workflows.
- Next.js frontend with Tailwind CSS and React Query.
- PostgreSQL + pgvector integration structure for vector embeddings.
- Neo4j Knowledge Graph integration routes.
- Celery worker orchestration for background AI jobs.
- Project-scoped Retrieval-Augmented Generation (RAG) endpoints.
- Docker Compose infrastructure for local development.

### Implemented
- JWT-based authentication system with secure HttpOnly cookies.
- Role-Based Access Control (RBAC) across all API endpoints.
- Real-time WebSocket connection for background job status updates.
- Isolated Project architecture to strictly separate tenant data.
- PromptBuilder with built-in prompt injection defense mechanics.

### Security
- Migrated from vulnerable LocalStorage tokens to secure session cookies.
- Added Refresh Token lifecycle management and database tracking.
- Secured endpoint routing to strictly enforce `project_id` matching JWT ownership.

### Infrastructure
- Configured modular LLM Provider Factory (OpenAI, Gemini, Anthropic).
- Architected MinIO object storage connectivity.
- Configured Pytest and Ruff for continuous integration testing.

### Known Issues
- Sandbox environments block necessary local TCP port bindings preventing native Next.js Turbopack compilation.
- Sandbox environments block outbound DNS resolution preventing Python CI test dependencies from installing (`aiosqlite`).
- E2E flow is unverified due to local infrastructure boot constraints in the CI/CD runners.
