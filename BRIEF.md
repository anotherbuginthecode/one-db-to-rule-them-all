# One Database to Rule Them All

> One database. Many responsibilities. An experiment in architectural simplicity.

Status: proposed v0.1 | Repository: `one-db-to-rule-them-all`

## 1. Context and motivation

Modern AI applications often introduce a relational database, vector store, cache, search engine and message broker before their requirements justify separate services. This project tests a simpler starting point: PostgreSQL as the only data infrastructure behind a small AI application.

The goal is not to prove that PostgreSQL is always superior. The goal is to understand how far it can go, what guarantees it provides, where workloads interfere, and when a specialized service becomes justified.

A second, equally important objective is learning by implementing the core mechanisms manually rather than delegating them to coding agents or hiding them behind abstractions.

The repository will be public and open source (MIT proposed), with independently runnable examples, reproducible experiments and documentation suitable for developers who want to learn or reuse individual components. A final Medium article, **One Database to Rule Them All**, will report the findings, including negative results.

### Inspiration

- [Just Fucking Use Postgres](https://www.justfuckingusepostgres.com): provocative simplicity-first philosophy.
- [Just use Postgres](https://mccue.dev/pages/8-16-24-just-use-postgres): evaluate specialization against actual requirements and operational cost.
- [How to Use PostgreSQL as a Cache, Queue, and Search Engine](https://www.freecodecamp.org/news/how-to-use-postgresql-as-a-cache-queue-and-search-engine/): practical patterns and mixed-workload experiments. Its comparisons are not evidence that PostgreSQL outperforms dedicated services.
- [PostgreSQL documentation](https://www.postgresql.org/docs/): primary reference for database semantics.
- [pgvector](https://github.com/pgvector/pgvector): vector indexing, similarity search and hybrid retrieval.

## 2. Research questions

1. Can one PostgreSQL instance support document storage, retrieval, asynchronous processing, caching, notifications and AI telemetry for a small application?
2. What correctness and recovery guarantees must the application implement itself?
3. How do latency, throughput, retrieval quality and resource usage change when workloads run concurrently?
4. What evidence would justify extracting a component into a dedicated service?
5. Can the resulting implementations be understood, reproduced and reused without an AI framework?

## 3. Product scope

Build a single-user, CLI-first experimental knowledge base, not a commercial research workspace. Ingest a small corpus of Markdown/text documents (URL ingestion optional), index chunks, search them, ask questions with source citations and inspect execution statistics. A worker processes asynchronous ingestion jobs. Each component also has a standalone experiment.

Illustrative CLI contract (names may evolve):

```sh
npm run cli -- ingest ./datasets/example.md
npm run cli -- jobs
npm run cli -- search "database architecture" --mode hybrid
npm run cli -- ask "When should I introduce a dedicated database?"
npm run cli -- stats
```

### In scope

- Relational storage, JSONB metadata, SQL migrations and transactions.
- Full-text search, pgvector similarity search, hybrid ranking.
- Durable PostgreSQL job queue with concurrent workers and recovery.
- Exact response cache, experimental semantic cache, expiry and invalidation.
- Persistent events and LISTEN/NOTIFY wake-up signals.
- Minimal conversation history, AI call tracing and usage/cost reporting.
- Integration tests, isolated and mixed-workload benchmarks, learning notes.

### Out of scope for v0.1

Frontend, authentication, multi-tenancy, deployment platform, arbitrary PDF/web scraping, knowledge graph, agent orchestration, production-grade distributed execution, external cache/broker/vector store, and generalized reusable framework packaging. AI evaluation beyond basic retrieval and answer checks is optional. Do not expand scope without explicit maintainer approval.

## 4. Architecture and constraints

```mermaid
flowchart TD
  CLI[CLI] --> APP[Application]
  APP --> DB[(PostgreSQL + pgvector)]
  WORKER[Background worker] --> DB
  APP --> MODEL[LLM / embedding provider]
  WORKER --> MODEL
```

One PostgreSQL instance is the only persistent data, search, caching and messaging infrastructure. External inference providers are allowed; they are not data infrastructure. Local test fixtures and exported benchmark reports are allowed. No Redis, Kafka, Elasticsearch, Pinecone or object storage dependency. PostgreSQL extensions are allowed with explicit justification.

Proposed stack: TypeScript, Node.js, `pg` driver, plain SQL migrations, PostgreSQL with pgvector, Docker Compose, direct model SDK, Vitest and Testcontainers. Benchmark using SQL and TypeScript scripts; k6 only if an HTTP interface is eventually needed. Pin versions and document resource limits. LangChain components can handle text splitting and expose a standard embedding interface. The core database experiments use explicit SQL and avoid ORMs and framework-managed retrieval. These are starting decisions, not immutable requirements.

Suggested layout:

```text
src/{db,ingestion,search,queue,cache,events,memory,tracing,cli}/
migrations/
datasets/
experiments/
benchmarks/
tests/
docs/{architecture,decisions,learning-journal}/
README.md
BRIEF.md
LICENSE
docker-compose.yml
```

Start with a single package. Extract modules only when responsibilities become clear. No premature monorepo or generic abstractions.

### Data model (conceptual)

- documents and chunks: source identity, content, version, metadata, search vector and embedding; retain provenance for citations.
- jobs: type, payload, status, attempts, available_at, lease expiry and claim token; durable storage.
- cache: request fingerprint, context/version metadata, expiry and response; optionally an embedding for semantic lookup.
- events: durable event ID, type, entity ID and payload; notification contains only a safe identifier.
- conversations/messages: minimal history with stable ordering.
- ai_runs: model, prompt version, timing, token counts, retrieval references and outcome. Avoid secrets and raw sensitive payloads by default.

## 5. Roadmap

Estimated effort: 45–65 hours, approximately 9–13 weeks at 5 hours/week; estimates are indicative, not deadlines. Each phase must produce a running increment, tests and a short learning note. Complete the essential path before optional enhancements.

### 00 — An Unexpected Journey (3–4h)

Goal: establish a reproducible environment and understand the database connection lifecycle.

- Configure Docker Compose, PostgreSQL/pgvector, environment variables, connection pool and SQL migrations.
- Create a minimal CLI and database health check; include a tiny public or synthetic fixture corpus.
- Study transactions, schema constraints, connection pooling and extension setup.

Done when: a clean checkout can start the database, run migrations and execute a health check using documented commands; no credentials are committed. Record selected versions and setup decisions.

### 01 — The Fellowship of the Database (4–6h)

Goal: build the smallest useful document and embedding pipeline.

- Model documents and chunks, metadata, provenance and content versions.
- Ingest local Markdown/text, chunk deterministically, generate embeddings through a provider interface and persist them.
- Provide a deterministic fake provider for tests. Keep external calls outside long-running database transactions.
- Explore constraints, upserts, JSONB and transactional writes.

Done when: repeated ingestion does not create unintended duplicates; failures are visible; chunks retain source references; tests run without paid model calls. Synchronous ingestion is acceptable until phase 03.

### 02 — The Two Searches (7–10h)

*Not all those who search are lost.*

Goal: implement and understand retrieval, rather than delegate it to a RAG framework.

- Implement keyword search using tsvector, tsquery and GIN; exact vector similarity using pgvector.
- Compare exact search against HNSW (IVFFlat optional); inspect EXPLAIN (ANALYZE, BUFFERS).
- Combine ranked lists using Reciprocal Rank Fusion. Implement question answering with citations and explicit insufficient-context behavior.
- Build a small labeled query/relevance dataset and compare search modes.

Done when: all three search modes run through the CLI; results have source IDs; the report records Recall@K, MRR and latency with corpus size, index settings and limitations. No invented answer citations.

### 03 — The Return of the Queue (7–10h)

Goal: replace synchronous ingestion with durable asynchronous execution.

- Atomically persist document metadata and enqueue work in one transaction.
- Claim eligible jobs using FOR UPDATE SKIP LOCKED in a short transaction, then process outside it.
- Implement retries, backoff, leases, stale claim protection and terminal failed jobs.
- Design idempotent writes and document at-least-once delivery; do not claim exactly-once execution. External model calls may be duplicated after failures.
- Study MVCC, locks and concurrent claims.

Done when: multiple workers can process jobs; a killed worker's expired job can be reclaimed; a stale worker cannot finalize a newer claim; retry exhaustion is visible; tests cover concurrency, transaction rollback and crashes. Measure throughput and queue delay.

### 04 — The Cache of Power (5–7h)

*My precious tokens.*

Goal: explore cheaper AI calls without compromising correctness.

- Implement exact response cache with a key including query, model, prompt and corpus version as appropriate.
- Add TTL, invalidation and expiry cleanup. Compare logged versus UNLOGGED tables for disposable entries.
- Prototype semantic cache using similarity and a configurable threshold; constrain hits to compatible context. Disable it by default until evaluated.

Done when: identical eligible requests avoid repeated inference; corpus/model/prompt changes invalidate relevant entries; expired entries miss; tests demonstrate false semantic hits and crash-related cache loss is acceptable. Report hit rate, false hit rate, latency and avoided calls/cost estimates.

### 05 — The Beacons of Gondor (3–5h)

Goal: notify workers or CLI observers without a separate broker.

- Persist events transactionally with state changes; use LISTEN/NOTIFY as a wake-up signal, not durable delivery.
- Use a dedicated listener connection and polling/reconciliation fallback. Handle startup races, reconnects and duplicate wake-ups.
- Document cursor/ordering guarantees; avoid assuming sequence allocation equals commit order. Use a safe recovery strategy that cannot skip late commits.

Done when: a disconnected consumer can reconnect and recover relevant durable events; duplicate notifications are harmless; notification payloads contain no secrets. Compare polling overhead and notification delay.

### 06 — The Eye of PostgreSQL (4–6h)

Goal: make the application observable using its existing database.

- Persist minimal conversation history, AI run metadata, token usage, durations, model/prompt versions and errors.
- Expose SQL-backed CLI stats for cache hits, job outcomes, retrieval/generation latency and estimated model cost.
- Document pricing assumptions and missing usage fields. Use pg_stat_statements where available.

Done when: a question can be traced from retrieval to response; failed calls appear in stats; cost estimates are distinguishable from measured usage; no API keys are stored in traces.

### 07 — Mount Doom (7–10h)

*You shall not pass the latency threshold.*

Goal: test the central hypothesis under concurrent workloads and failure scenarios.

- Benchmark search, cache, queue and notification individually, then concurrently against the same instance and resource limits.
- Use deterministic fake inference for infrastructure tests; report real-provider end-to-end timings separately if tested.
- Record corpus size, versions, hardware, concurrency, warm-up, duration, repetitions and raw measurements.
- Examine p50/p95/p99 latency, throughput, errors, queue lag, CPU, memory, I/O, locks and index size where relevant.
- Define workload targets before running tests; use exploratory results to identify bottlenecks, not to retrofit success criteria.

Done when: benchmark commands and results are reproducible; isolated and mixed workloads are comparable; correctness/recovery tests pass or documented limitations remain; conclusions identify when a separate service might be warranted. No claims of superiority to Redis/Kafka/etc. without equivalent direct comparisons.

### 08 — There and Back Again (5–7h)

Goal: publish a useful, honest reference implementation and article.

- Polish README, quickstart, license, architecture notes and standalone examples.
- Document limitations, trade-offs, failures and reproduction instructions; remove secrets and private/copyright-restricted fixtures.
- Write the English Medium article from the actual learning journal and measured results, crediting the three inspirations.

Done when: a developer can reproduce the demo and experiments from a fresh checkout; repository is public with a license; article links to actual code and results. No fabricated benchmarks or hindsight claims.

## 6. Experimental methodology

Use fixed seeded fixtures and query sets; record all changes to configurations and corpus versions. Separate retrieval quality from system latency and model quality. Compare like-for-like workloads; distinguish cold and warm runs. Keep raw outputs and scripts under benchmarks/. A small labeled retrieval set is acceptable if its size and bias are stated. Treat any LLM judge as optional, versioned and imperfect; prefer human-labeled checks for calibration.

Define concrete target workloads and acceptable latency/error/queue-delay thresholds with the maintainer before phase 07. The thresholds are not yet selected. A failed hypothesis is a valuable outcome, not a reason to hide results.

## 7. AI collaboration contract

The maintainer is the primary designer and implementer. AI is a mentor, brainstorming partner and reviewer by default, not an autonomous coding agent.

- Read this brief and inspect current code, decisions and tests before suggesting changes. Identify the active phase and avoid unrelated scope expansion.
- Default to discussion, conceptual explanations, questions that challenge assumptions, official documentation references, edge cases and test ideas. Do not write or modify core implementation unless explicitly requested.
- For core SQL, queue, retrieval, cache and transaction logic, offer hints and small illustrative snippets before complete solutions. Explain why a pattern works, its guarantees and alternatives.
- When reviewing code, distinguish correctness bugs, performance concerns, maintainability suggestions and optional improvements. Provide evidence or a reproducible test for important claims.
- When asked to implement, agree on the smallest change consistent with the current phase; avoid broad rewrites, speculative abstractions and new dependencies. Explain changes and verification. Never claim tests were run if they were not.
- Ask before altering project scope or architectural constraints, executing destructive commands, adding paid dependencies, publishing data or making repository-wide changes.
- Check version-specific behavior against primary documentation. Never invent benchmark results, API semantics, citations or completed work.
- Keep secrets out of code, logs, fixtures and prompts; use parameterized SQL and safe input handling.
- Update decision and learning notes only with verified findings and clearly labeled hypotheses. The maintainer owns final decisions.

Suggested session opening: identify the current phase, summarize what already works, identify the next small task and the concept the maintainer should learn. Suggested session closing: what changed, what was verified, what remains uncertain and what to document next.

## 8. Learning journal template

For each experiment capture:

- Problem and hypothesis.
- Alternatives considered and reason for selection.
- PostgreSQL mechanism and guarantees, with source links.
- Implementation and design decisions.
- Failure modes and tests.
- Measurements and reproduction commands.
- Trade-offs, unexpected findings and when to choose another service.
- What I implemented myself and what AI helped with, when relevant.

## 9. Global definition of done

- [ ] One PostgreSQL instance is the only application data infrastructure.
- [ ] CLI knowledge base supports ingestion, jobs, search, questions and stats.
- [ ] Five independently runnable experiments: hybrid search, queue, cache, pub/sub and mixed workload.
- [ ] Integration tests cover key correctness and recovery scenarios.
- [ ] Benchmark results are reproducible and limitations documented.
- [ ] Public repository has quickstart, architecture notes, examples and open-source license.
- [ ] Medium article reflects actual findings.

## 10. Article direction

Title: **One Database to Rule Them All**

Subtitle: *Building an AI application with PostgreSQL, and finding out where simplicity ends.*

Narrative: introduce the three articles, explain the experiment and the personal choice to build manually, walk through the most instructive integrations, present results and failures, and conclude with criteria for adding specialized infrastructure. Use the LOTR-inspired phase names sparingly as editorial framing. No conclusion is predetermined.

> The goal isn't to prove that PostgreSQL can do everything. It's to understand how much complexity we introduce before we actually need it.

## 11. Current status and open decisions

All phases are proposed and unimplemented at the time of this brief. No benchmark results are claimed. Exact PostgreSQL/pgvector versions, model provider, embedding dimensions, benchmark targets and corpus are to be selected in the relevant phases. MIT is a proposed license; confirm before publishing. Initial priority: phase 00, then a small end-to-end vertical slice. Keep scope deliberately small.
