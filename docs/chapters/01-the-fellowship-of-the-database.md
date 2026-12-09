# 01 · The Fellowship of the Database

*Complete. Verified on 2026-12-09.*

If an answer cites a passage today and I edit the Markdown file tomorrow, which version should the citation open? I'm starting with that question because the answer depends on what I store during ingestion, well before I rank a search result or call a model.

## A file, a revision and a passage

The first schema uses the source path as the document's identity. A revision keeps the source Markdown and a SHA-256 digest. The unique constraint on document ID and digest gives the ingestion pipeline a way to recognize identical content at the same path. A chunk belongs to a specific revision and has an ordinal within it. It can also carry a section heading to help a reader find the passage. [Schema](../../migrations/002_create_documents_metadata.sql)

This makes a choice about renames. With path-based identity, importing the same contents from a new path gives them a separate document identity. It also makes a choice about edits. When the digest changes at the same path, the schema holds a new revision alongside the old one. The importer resolves the file and stores its path relative to the repository root. Reimporting an earlier version makes that revision current again. A composite foreign key ensures that the current revision belongs to the document that points to it. [Importer](../../src/ingestion/ingest.ts) · [Schema](../../migrations/002_create_documents_metadata.sql)

## Where the embedding fits

The embedding provider and the schema already share one constraint. The provider requests normalized embeddings from `Xenova/all-MiniLM-L6-v2` and checks that the result has 384 values. The chunk table uses `vector(384)`. Changing the model or the embedding procedure will raise a question about compatibility with existing vectors, even if the dimension stays the same. [Embedding provider](../../src/ingestion/provider.ts) · [Schema](../../migrations/002_create_documents_metadata.sql)

The importer extracts headings and attribution from the corpus. LangChain's `RecursiveCharacterTextSplitter` splits each section at paragraph, line, or space boundaries. It uses MiniLM's tokenizer for a 256-token budget including special tokens. The importer checks the resulting chunks before embedding. The supported Markdown subset uses ATX headings and the attribution fields found in the corpus. [Chunker](../../src/ingestion/chunk.ts) · [LangChain splitter](https://reference.langchain.com/javascript/langchain-textsplitters/RecursiveCharacterTextSplitter) · [Model card](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2#intended-uses)

MiniLM runs locally with Transformers.js 3.8.1 and the pinned model revision `751bff37182d3f1213fa05d7196b954e230abad9`, using FP32, mean pooling, and L2 normalization. The earlier smoke check with Transformers.js 4.3.2 stopped during import on the Intel Mac because its ONNX Runtime package lacked a macOS x64 binding. The pinned Transformers.js release loaded the Intel binding and passed the real embedding check under Node.js 24.21.0. [Manual embedding check](../../tests/manual/embedding-provider.mjs) · [Upstream Intel binding issue](https://github.com/huggingface/transformers.js/issues/1634)

The local adapter implements LangChain Core's `Embeddings` contract. Ingestion uses `embedDocuments` with bounded batches, and retrieval can use `embedQuery` with the same model settings. The published Hugging Face integration is part of the sunset `@langchain/community` package. The adapter uses `@langchain/core` and the existing Transformers.js runtime. [Provider](../../src/ingestion/provider.ts) · [LangChain embedding interface](https://reference.langchain.com/javascript/langchain-core/embeddings/Embeddings) · [Sunset announcement](https://github.com/langchain-ai/langchainjs-community/issues/61)

## The transaction boundary

The importer first looks for the digest and ingestion version at the same source path so a known revision can skip inference. Migration `003` marks previous rows as version 1. Reimporting their content with the LangChain splitter creates a version 2 revision and keeps the original chunks available for citations. A new revision's embeddings are prepared before opening a write transaction. Inside the transaction, the importer locks the document row and checks again for the revision. Concurrent imports may both compute embeddings, but only one writes the revision and its chunks. Switching the current revision is part of the same transaction. [Migration](../../migrations/003_version_ingestion.sql) · [Importer](../../src/ingestion/ingest.ts) · [PostgreSQL row locks](https://www.postgresql.org/docs/18/explicit-locking.html#LOCKING-ROWS)

## Phase acceptance

The LangChain checks ran on macOS Intel with Node.js 24.21.0, PostgreSQL 18.7, pgvector 0.8.7, LangChain Core 1.2.13 and Text Splitters 1.0.2. The database ran in an isolated Compose project. All three migrations applied in order. The Phase 00 health check also passed against that instance.

| Criterion | Evidence |
| --- | --- |
| Reimport without duplicates | The integration tests passed for sequential and concurrent imports. The `A → B → A` test reused the original revision and made it current again. The rename test created a distinct document. An upgrade test created a legacy revision before migration `003` and verified that reimporting activated the LangChain revision while preserving the original chunks. |
| Make failures visible and keep writes atomic | An injected provider error left no document. A PostgreSQL check constraint rejected the second chunk of a new revision and rolled back the first chunk and the revision, preserving the previous current revision. |
| Preserve source references | Importing the [Tautz fixture](../../datasets/tautz-2004-honeybee-odometry.md) through the CLI yielded four chunks. A join returned their original headings, source path, DOI `10.1371/journal.pbio.0020211` and 384 dimensions. A second CLI run returned `unchanged` for the same revision and four chunks. |
| Run tests without paid inference | `npm test` passed four chunking tests. `npm run test:integration` passed five tests with the fake provider. The real MiniLM smoke check confirmed 384 finite, normalized values for document and query embeddings. |

## Conclusion

The source path identifies a document, its digest identifies the imported bytes, and the ingestion version identifies how those bytes were processed. Keeping these three facts separate lets an import reuse its work and keeps a citation tied to the chunk it originally retrieved. The [quickstart](../../README.md#import-a-document) records the reproduction commands. Test documents were imported into the isolated instance.

## What comes next

Phase 02 starts by annotating which passages answer a small set of questions. Freeze the corpus and ingestion version before comparing lexical, exact vector, and hybrid search. Identify a relevant passage by its source path, section, and chunk ordinal so its label survives a fresh database import.
