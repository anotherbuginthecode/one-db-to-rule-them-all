CREATE TABLE documents (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source_path text NOT NULL UNIQUE CHECK (source_path <> '')
);

CREATE TABLE document_revisions (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    document_id bigint NOT NULL REFERENCES documents(id),
    content_sha256 text NOT NULL CHECK (content_sha256 ~ '^[0-9a-f]{64}$'),
    source_markdown text NOT NULL,
    title text,
    doi text,

    UNIQUE (document_id, content_sha256),
    UNIQUE (document_id, id)
);

ALTER TABLE documents
    ADD COLUMN current_revision_id bigint,
    ADD CONSTRAINT documents_current_revision_fkey
        FOREIGN KEY (id, current_revision_id)
        REFERENCES document_revisions (document_id, id);

CREATE TABLE chunks (
    revision_id bigint NOT NULL REFERENCES document_revisions(id),
    ordinal integer NOT NULL CHECK (ordinal >= 0),
    section_heading text,
    content text NOT NULL CHECK (content <> ''),
    embedding vector(384) NOT NULL,

    PRIMARY KEY (revision_id, ordinal)
);
