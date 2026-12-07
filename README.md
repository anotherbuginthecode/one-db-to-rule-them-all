# One Database to Rule Them All

> One database. Many responsibilities. An experiment in architectural simplicity.

An open-source experiment exploring PostgreSQL as the only data infrastructure behind a small AI application.

**Status:** planning / Phase 00. No working demo or benchmark results yet.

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

Implementation has not started yet. Setup instructions, runnable examples and benchmark reproduction commands will be added as phases are completed.

Feedback on assumptions, correctness and experimental design is welcome via GitHub issues. Please discuss scope changes before implementing them.

## Inspiration

- [Just Fucking Use Postgres](https://www.justfuckingusepostgres.com)
- [Just use Postgres](https://mccue.dev/pages/8-16-24-just-use-postgres)
- [How to Use PostgreSQL as a Cache, Queue, and Search Engine](https://www.freecodecamp.org/news/how-to-use-postgresql-as-a-cache-queue-and-search-engine/)

## License

[MIT](LICENSE).
