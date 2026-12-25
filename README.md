# Research OS

A local-first operating system for manuscripts, experiments, reviews and deadlines. Being built in phases; see the commit history.

## Decision on the earlier work

An earlier public repository, `ResearchOS`, was inspected first. **Decision: rebuild from scratch here, and leave that repository untouched.**

- It is a FastAPI, Celery, Neo4j, Redis, MinIO and pgvector platform for automated literature review. It needs five services and LLM keys, so it cannot run key-free on Vercel, and its scope barely overlaps with this one.
- Its frontend is missing. `web` was committed as a pointer to a nested repository that was never pushed, so there was no interface to extend.
- Its own `KNOWN_LIMITATIONS.md` lists the project, plugin, graph and notification screens as empty for lack of endpoints.

What was worth keeping (specifications, templates, and the working files of one review project) is on the `archive/legacy-researchos` branch. The idea of a claim ledger, where every claim points at its evidence, was carried into this app.
