-- One row per web page.
CREATE TABLE documents (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    url          TEXT NOT NULL UNIQUE,   -- the same page can't be added twice
    title        TEXT,
    markdown     TEXT,
    content_hash TEXT,                   -- tells us if a page changed since last time
    status       TEXT NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'ready', 'failed')),
    error        TEXT,                   -- why it failed
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Many rows per page: the pieces we actually search.
CREATE TABLE chunks (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    document_id  BIGINT NOT NULL REFERENCES documents (id) ON DELETE CASCADE,
    position     INT NOT NULL,              -- order inside the page
    heading_path TEXT NOT NULL DEFAULT '',  -- e.g. 'Queues > Retries'
    content      TEXT NOT NULL,
    embedding    VECTOR(1536) NOT NULL,     -- size of text-embedding-3-small
    -- Postgres fills this in by itself, for keyword search.
    fts          TSVECTOR GENERATED ALWAYS AS
                 (to_tsvector('english', heading_path || ' ' || content)) STORED,
    UNIQUE (document_id, position)
);

-- Search by meaning (cosine distance).
CREATE INDEX chunks_embedding_idx ON chunks USING hnsw (embedding vector_cosine_ops);

-- Search by words.
CREATE INDEX chunks_fts_idx ON chunks USING gin (fts);
