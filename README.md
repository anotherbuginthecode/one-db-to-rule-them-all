# One Database to Rule Them All

> One database. Many responsibilities. An experiment in architectural simplicity.

An open-source experiment exploring PostgreSQL as the only data infrastructure behind a small AI application.

**Status:** Phase 00 complete. The PostgreSQL setup and CLI health check are ready to reproduce.

## Why?

How far can a modern AI application go before PostgreSQL stops being enough?

Rather than assume that every workload needs a dedicated service, this project explores relational storage, vector and full-text search, durable queues, caching, notifications and AI telemetry in one database. The goal is to understand correctness, performance, operational trade-offs and when specialization is warranted, not to prove that PostgreSQL always wins.

The reference application will be a small CLI-first knowledge base. Individual experiments will be independently runnable. Core mechanisms will be implemented and studied directly, without hiding them behind AI frameworks.

## The journey

| Phase | Experiment |
| --- | --- |
| 00 | An Unexpected Journey: setup and database foundations |
| 01 | The Fellowship of the Database: document ingestion |
| 02 | The Two Searches: keyword, vector and hybrid retrieval |
| 03 | The Return of the Queue: durable background jobs |
| 04 | The Cache of Power: exact and semantic caching |
| 05 | The Beacons of Gondor: persistent events and notifications |
| 06 | The Eye of PostgreSQL: memory and AI telemetry |
| 07 | Mount Doom: mixed-workload benchmarks and failure testing |
| 08 | There and Back Again: documentation and findings |

See [BRIEF.md](BRIEF.md) for the research questions, proposed architecture, detailed roadmap and experimental methodology. Plans may change as evidence emerges.

## Getting started

The Phase 00 health check connects to PostgreSQL from the host, reports the database name and checks that `vector` is installed. Start from a clean checkout with Node.js 26 LTS, Docker Compose, OpenSSL, and port 5432 available.

```sh
npm ci
npm run build

export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
docker compose up -d pgvector
docker compose exec -T pgvector pg_isready -h 127.0.0.1 -U postgres -d postgres
```

Once `pg_isready` reports `accepting connections`, apply the first migration to the fresh database.

```sh
docker compose exec -T pgvector psql -X -U postgres -d postgres \
  -v ON_ERROR_STOP=1 --single-transaction -f - < migrations/001_enable_vector.sql
```

Run the health check from the same shell.

```sh
PGHOST=127.0.0.1 PGPORT=5432 PGUSER=postgres PGDATABASE=postgres \
  PGPASSWORD="$POSTGRES_PASSWORD" npm run health
```

The expected output includes `PostgreSQL OK: postgres` and `Vector Extension Status: installed (version: 0.8.7)`, followed by exit code `0`. On a fresh database before the migration, the CLI reports the missing extension and exits with code `1`. The image reads `POSTGRES_PASSWORD` when it first initializes the database. When reusing existing database storage, use the password set at initialization. [Phase 00 journal](docs/chapters/00-an-unexpected-journey.md)

Feedback on assumptions, correctness and experimental design is welcome via GitHub issues. Please discuss scope changes before implementing them.

## Inspiration

- [Just Fucking Use Postgres](https://www.justfuckingusepostgres.com)
- [Just use Postgres](https://mccue.dev/pages/8-16-24-just-use-postgres)
- [How to Use PostgreSQL as a Cache, Queue, and Search Engine](https://www.freecodecamp.org/news/how-to-use-postgresql-as-a-cache-queue-and-search-engine/)

## License

[MIT](LICENSE).
