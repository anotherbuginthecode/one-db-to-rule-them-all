# One Database to Rule Them All

I'm building a small AI knowledge base with PostgreSQL as its only data service. It will ingest Markdown documents, retrieve relevant passages and answer questions with citations. I want to find out what happens when retrieval, background jobs and caching share a database, and what would justify giving any of them a service of its own.

I'm writing the SQL and application code for the core mechanisms so I can follow each guarantee to its source. Can a worker recover a job after a crash? Will an answer still point to the right passage after the source changes? What happens to search latency while workers are writing? This journal follows the decisions, the experiments that test them and what I take into the next phase.

## Journal

- [00 · An Unexpected Journey](docs/chapters/00-an-unexpected-journey.md). When does `vector` become visible to another session, and why can a successful health check still hang on exit? The database setup and CLI check have been verified from a clean checkout.
- [01 · The Fellowship of the Database](docs/chapters/01-the-fellowship-of-the-database.md). How do I keep a retrieved passage tied to the exact version of its source? The ingestion path has been verified with a fake provider and with MiniLM.

The next experiments cover keyword, vector and hybrid retrieval, then durable jobs, caching, notifications and AI telemetry. I'll use isolated and mixed workloads to see where sharing an instance affects latency and throughput. [Project brief and roadmap](BRIEF.md)

## Getting started

The Phase 00 health check connects to PostgreSQL from the host, reports the database name and checks that `vector` is installed. Start from a clean checkout with Node.js 26 (verified with 26.14.0), Docker Compose, OpenSSL, and port 5432 available.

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

The expected output includes `PostgreSQL OK: postgres` and `Vector Extension Status: installed (version: 0.8.7)`, followed by exit code `0`. On a fresh database before the migration, the CLI reports the missing extension and exits with code `1`. The image reads `POSTGRES_PASSWORD` when it first initializes the database. When reusing existing database storage, use the password set at initialization.

### Import a document

The ingestion command was verified with Node.js 24 LTS on macOS Intel. After enabling `vector`, apply the document schema and ingestion-version migration in order. If `002` is already applied, start with `003`.

```sh
docker compose exec -T pgvector psql -X -U postgres -d postgres \
  -v ON_ERROR_STOP=1 --single-transaction -f - < migrations/002_create_documents_metadata.sql
docker compose exec -T pgvector psql -X -U postgres -d postgres \
  -v ON_ERROR_STOP=1 --single-transaction -f - < migrations/003_version_ingestion.sql
```

From the repository root, build and import a corpus file:

```sh
npm run build
PGHOST=127.0.0.1 PGPORT=5432 PGUSER=postgres PGDATABASE=postgres \
  PGPASSWORD="$POSTGRES_PASSWORD" npm run cli -- ingest datasets/tautz-2004-honeybee-odometry.md
```

The first import downloads the pinned MiniLM model if its files are missing from the local cache. LangChain splits each section and provides the embedding interface. The command reports the source path, revision ID, chunk count, and one of three statuses. `imported` creates a revision, `unchanged` reuses the current revision, and `reactivated` makes an earlier revision current. Each chunk keeps its section heading and position within its original revision. The first reimport after migrating an existing database builds a new revision with the LangChain splitter and preserves earlier chunks for citations.

Run `npm test` for chunking tests. To run `npm run test:integration`, set `PHASE01_TEST_DATABASE_URL` to a disposable PostgreSQL database with migration `001` applied. The test suite creates its own schema, applies `002` and `003`, and uses a deterministic fake provider. Run `node tests/manual/embedding-provider.mjs` after the build to check the real embedding provider.

Feedback on correctness, assumptions and experiment design is welcome via GitHub issues. Please discuss scope changes before implementing them.

## Inspiration

- [Just Fucking Use Postgres](https://www.justfuckingusepostgres.com)
- [Just use Postgres](https://mccue.dev/pages/8-16-24-just-use-postgres)
- [How to Use PostgreSQL as a Cache, Queue, and Search Engine](https://www.freecodecamp.org/news/how-to-use-postgresql-as-a-cache-queue-and-search-engine/)

## License

[MIT](LICENSE).
