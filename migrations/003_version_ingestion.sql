ALTER TABLE document_revisions
    ADD COLUMN ingestion_version integer NOT NULL DEFAULT 1
        CHECK (ingestion_version > 0);

ALTER TABLE document_revisions
    ALTER COLUMN ingestion_version DROP DEFAULT,
    DROP CONSTRAINT document_revisions_document_id_content_sha256_key,
    ADD CONSTRAINT document_revisions_source_version_key
        UNIQUE (document_id, content_sha256, ingestion_version);
