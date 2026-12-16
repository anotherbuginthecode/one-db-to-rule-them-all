# one-db-to-rule-them-all

A learning project: how far can a single Postgres take an application?
It builds a small RAG (Retrieval-Augmented Generation) app, then uses the same database as a job queue, a cache and a pub/sub system.

## Status

Work in progress. So far you can run the API's health check and turn a web page into Markdown.

| Phase | What | Status |
|---|---|---|
| 1 | RAG with pgvector and full-text search | in progress |
| 2 | High volume ingestion with pg-boss | planned |
| 3 | Cache for frequently asked questions | planned |
| 4 | Pub/sub with `LISTEN/NOTIFY` | planned |

Phase 1:

- [x] Project setup and migrations
- [x] Database schema
- [x] Web page to Markdown
- [ ] Chunking
- [ ] Embeddings and storage
- [ ] Hybrid search
- [ ] Answers with sources
- [ ] Web app

## Getting started

You need Docker, pnpm and Node.js 24 LTS.

```sh
cp .env.template .env   # API keys are not used by the commands below
pnpm install
docker compose up -d
pnpm migrate
pnpm dev
```

Then check that the API reaches the database:

```sh
curl localhost:3000/health
```

Turn a web page into Markdown:

```sh
pnpm preview https://mccue.dev/pages/8-16-24-just-use-postgres
```

Run the checks:

```sh
pnpm test
pnpm typecheck
```

## Structure

```
src/
  api/
    domain/          rules and types, no libraries
    application/     use cases and the interfaces they need
    infrastructure/  Postgres, web pages, OpenAI
    http/            Hono routes
    cli/             command line tools
    main.ts          wires everything together
  client/            web app (not built yet)
migrations/          SQL files, applied in order
tests/
```

## Security note

The app downloads the links it is given and does not block domains or redirects that point to a private network. Run it locally, and don't expose it to untrusted users.

## Inspired by

- [pgvector with Node.js](https://rivestack.io/blog/pgvector-nodejs-semantic-search)
- [pgvector hybrid search](https://rivestack.io/blog/hybrid-search-pgvector-postgres)
- [Just Fucking Use Postgres](https://www.justfuckingusepostgres.com/)
- [Just use Postgres](https://mccue.dev/pages/8-16-24-just-use-postgres)
- [PostgreSQL as a cache, queue and search engine](https://www.freecodecamp.org/news/how-to-use-postgresql-as-a-cache-queue-and-search-engine/)

## License

[MIT](LICENSE)
