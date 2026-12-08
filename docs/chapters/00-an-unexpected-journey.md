# 00 - An Unexpected Journey

**Status** Complete (verified).

## The problem

Phase 00 starts with a reproducible PostgreSQL environment. The first exercise used two sessions to check when an extension becomes visible, what rollback does, and whether installation applies across databases. The Compose setup takes the same mechanism through an explicit SQL migration. The phase also calls for a minimal CLI, a connection pool, a health check, and a tiny fixture corpus. [Phase 00 roadmap](../../BRIEF.md#00--an-unexpected-journey-34h)

## Initial hypothesis

The image makes the `vector` extension available. Installing it changes the current database as part of a transaction. The predicted observations were that the installing session could see its own uncommitted change, a second session could see it after commit, and a different database would still need its own installation.

## Evidence and experiments

The disposable container used `pgvector/pgvector:0.8.7-pg18-trixie`. Two `psql` sessions confirmed that they were connected to `phase00` and had different backend PIDs. Session A ran `BEGIN` and `CREATE EXTENSION vector`. Both sessions checked the same catalog view after each step.

```sql
SELECT current_database(), default_version, installed_version
FROM pg_available_extensions
WHERE name = 'vector';
```

| Check | Session A | Session B |
| --- | --- | --- |
| Initial state in `phase00` | `NULL` | `NULL` |
| A created the extension inside an open transaction | `0.8.7` | `NULL` |
| A rolled back | `NULL` | `NULL` |
| A retried and committed | The install transaction committed | `0.8.7` on a fresh query |
| B switched to `postgres` on the same server | Still connected to `phase00` | `NULL` |

The version values in the table are for `installed_version`. The catalog continued to advertise `0.8.7` as the default version. Rollback undid the installation in `phase00`, and the committed installation applied only to `phase00`. [Available extensions](https://www.postgresql.org/docs/18/view-pg-available-extensions.html) · [Transactions](https://www.postgresql.org/docs/18/tutorial-transactions.html) · [CREATE EXTENSION](https://www.postgresql.org/docs/18/sql-createextension.html)

## Alternatives and decisions

The project uses PostgreSQL's native full-text search for lexical retrieval and pgvector for embedding similarity. A plain PostgreSQL image and a scratch table could demonstrate transaction visibility. The pgvector image also lets Phase 00 practice the extension setup required by the roadmap. The tag specifies pgvector 0.8.7, PostgreSQL major version 18, and Debian Trixie. The exact PostgreSQL minor version was read from the running Compose server. [PostgreSQL full-text search](https://www.postgresql.org/docs/18/textsearch-tables.html) · [pgvector](https://github.com/pgvector/pgvector)

The first migration uses plain `CREATE EXTENSION vector`. Applying it again to a database where the extension is already enabled raises an error, making an unexpected starting state visible. [CREATE EXTENSION](https://www.postgresql.org/docs/18/sql-createextension.html)

## Implementation

The [Compose configuration](../../docker-compose.yml) defines a `pgvector` service with `postgres` as the database. A read-only catalog query against the running service verified PostgreSQL 18.7 and pgvector 0.8.7 available with `installed_version = NULL` before the migration.

The maintainer wrote [001_enable_vector.sql](../../migrations/001_enable_vector.sql) and reported that applying it succeeded. The command used for this step was provided as follows.

```sh
docker compose exec -T pgvector \
  psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 \
  --single-transaction -f - < migrations/001_enable_vector.sql
```

This pipes the local file into `psql` in the container. `ON_ERROR_STOP` makes SQL errors stop script execution, and `--single-transaction` wraps the script in a transaction. The Compose configuration and migration are working-tree files at this point. [psql reference](https://www.postgresql.org/docs/18/app-psql.html)

After applying the migration, the maintainer reran the catalog query above against the Compose service and reported `current_database() = postgres` and `installed_version = 0.8.7`. The before-and-after checks establish that `vector` is enabled in the configured database.

The host-side [CLI health check](../../src/cli/health.ts) reads connection settings from the environment, queries the database name, and checks whether `vector` has an installed version. With a single `pg.Client`, the maintainer reported exit codes `0` with the extension present and `1` with it absent.

## What went wrong

During the switch to `pg.Pool`, the CLI hung when shutting down. The first version called `pool.connect()` and discarded the client it returned. That call checks out a client, which must be released before `pool.end()` can finish. Each `pool.query()` already checks out a client and returns it when the query finishes. [node-postgres pooling](https://node-postgres.com/features/pooling)

The current CLI uses `pool.query()` for both independent checks and calls `pool.end()` in `finally`. A multi-statement transaction would use one client obtained through `pool.connect()` and return it with `release()` after commit or rollback. [node-postgres transactions](https://node-postgres.com/features/transactions)

After removing the unused `pool.connect()` call, the maintainer reran the CLI with `vector` present and absent. Both runs returned to the prompt, with exit code `0` when the extension was installed and `1` when it was absent. These were manual checks.

## Clean-checkout verification

On 2026-12-08, a fresh local clone at `ac81446` started with no `.env`, compiled output, or installed dependencies. The smoke check ran on the versions below. The temporary Compose project overrode the container name and assigned a free loopback port to avoid collisions with the development database. The test read that port from Compose and passed it to the host-side CLI as `PGPORT`.

| Component | Version used |
| --- | --- |
| Node.js | 26.14.0 |
| npm | 11.10.1 |
| Docker Compose | 5.7.1 |
| PostgreSQL | 18.7 (Debian 18.7-1.pgdg13+2) |
| pgvector | 0.8.7 |
| Container image | `pgvector/pgvector:0.8.7-pg18-trixie` |
| Resolved image digest | `sha256:ab49524d18df7200b74ac9a475e1db6297fc1eb57da4c214c63d10ecc4b754fa` |

Compose applies no explicit CPU or memory limits to this service. The test checked correctness and process exit behavior.

| [Phase 00 criterion](../../BRIEF.md#00--an-unexpected-journey-34h) | Evidence |
| --- | --- |
| Start PostgreSQL from a clean checkout | `npm ci` and `npm run build` succeeded. Compose started PostgreSQL, and `pg_isready` reported that it was accepting connections. |
| Apply the SQL migration | The extension catalog changed from `installed_version = NULL` to `0.8.7` after the migration returned `CREATE EXTENSION`. |
| Run the CLI health check | The CLI connected over TCP. It returned to the prompt with exit code `1` before the migration and `0` afterward. Both runs completed within the smoke check's 15-second timeout. |
| Keep credentials out of Git | Compose reads the password from the environment, and the test generated it in the shell. Local environment files are ignored. |
| Include a small corpus | Three English Markdown summaries cover [terrain and distance](../../datasets/tautz-2004-honeybee-odometry.md), [mantis risk and recruitment](../../datasets/bray-nieh-2014-mantis-foraging.md), and [hornet threats and stop signals](../../datasets/tan-2016-honey-bee-stop-signals.md). Each records its DOI and source license. |
| Study schema constraints | A temporary-table test confirmed that PostgreSQL rejects duplicate names through `UNIQUE`, missing counts through `NOT NULL`, and zero counts through `CHECK (copies > 0)`. |
| Document the setup and decisions | The [quickstart](../../README.md#getting-started) records the startup, migration, and health-check commands. The table above records the versions tested. |

## Next step

Phase 01 starts with document identity and chunk provenance. Decide what identifies a document across repeated imports and what each chunk must retain to point back to its source. Use one corpus file to verify those choices before adding embeddings.
