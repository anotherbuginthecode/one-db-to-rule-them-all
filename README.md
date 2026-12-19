# one-db-to-rule-them-all

A learning project: how far can a single Postgres take an application?
It builds a small RAG (Retrieval-Augmented Generation) app, then uses the same database as a job queue, a cache and a pub/sub system.

## Status

Work in progress. Phase 1 works: add web pages, then chat with them.

| Phase | What | Status |
|---|---|---|
| 1 | RAG with pgvector and full-text search | done |
| 2 | High volume ingestion with pg-boss | planned |
| 3 | Cache for frequently asked questions | planned |
| 4 | Pub/sub with `LISTEN/NOTIFY` | planned |

Phase 1:

- [x] Project setup and migrations
- [x] Database schema
- [x] Web page to Markdown
- [x] Chunking
- [x] Embeddings and storage
- [x] Hybrid search
- [x] Answers with sources
- [x] Web app

## Getting started

You need Docker, pnpm and Node.js 24 LTS.

```sh
cp .env.template .env   # set OPENAI_API_KEY and GROQ_API_KEY
pnpm install
docker compose up -d
pnpm migrate
pnpm dev
```

In a second terminal, start the web app and open <http://localhost:5173>:

```sh
pnpm dev:web
```

To check that the API reaches the database:

```sh
curl localhost:3000/health
```

Ingest a page, then list what is stored:

```sh
curl -X POST localhost:3000/documents -H 'content-type: application/json' \
  -d '{"url": "https://mccue.dev/pages/8-16-24-just-use-postgres"}'
curl localhost:3000/documents
```

Search the stored pages (`mode` is `hybrid`, `vector` or `text`):

```sh
curl -X POST localhost:3000/search -H 'content-type: application/json' \
  -d '{"query": "how do workers avoid taking the same job?"}'
pnpm evaluate   # compares the three modes on eval/questions.json
```

Ask a question and get an answer with its sources (set `GROQ_MODEL` to change the model):

```sh
curl -X POST localhost:3000/ask -H 'content-type: application/json' \
  -d '{"question": "How can Postgres work as a job queue?"}'
```

Turn a web page into Markdown without storing it:

```sh
pnpm preview https://mccue.dev/pages/8-16-24-just-use-postgres
# add --chunks to see how it is split for search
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
  client/            web app: React, Vite, shadcn/ui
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
