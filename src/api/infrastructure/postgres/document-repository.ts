import type pg from "pg"
import pgvector from "pgvector/pg"
import type { DocumentRepository } from "../../application/ports"

export function createDocumentRepository(pool: pg.Pool): DocumentRepository {
  return {
    async findByUrl(url) {
      const { rows } = await pool.query(
        `SELECT status, content_hash AS "contentHash" FROM documents WHERE url = $1`,
        [url],
      )
      return rows[0] ?? null
    },

    async save(article, contentHash, chunks) {
      // A transaction needs a single connection from the pool.
      const client = await pool.connect()
      try {
        await client.query("BEGIN")
        const { rows } = await client.query(
          `INSERT INTO documents (url, title, markdown, content_hash, status)
           VALUES ($1, $2, $3, $4, 'ready')
           ON CONFLICT (url) DO UPDATE SET
             title = EXCLUDED.title, markdown = EXCLUDED.markdown,
             content_hash = EXCLUDED.content_hash, status = 'ready',
             error = NULL, updated_at = now()
           RETURNING id`,
          [article.url, article.title, article.markdown, contentHash],
        )
        const documentId = rows[0].id

        await client.query("DELETE FROM chunks WHERE document_id = $1", [documentId])
        for (const chunk of chunks) {
          await client.query(
            `INSERT INTO chunks (document_id, position, heading_path, content, embedding)
             VALUES ($1, $2, $3, $4, $5)`,
            [documentId, chunk.position, chunk.headingPath, chunk.content, pgvector.toSql(chunk.embedding)],
          )
        }
        await client.query("COMMIT")
      } catch (error) {
        await client.query("ROLLBACK")
        throw error
      } finally {
        client.release()
      }
    },

    async saveFailure(url, error) {
      // A page that is already searchable stays "ready" if a refresh fails.
      await pool.query(
        `INSERT INTO documents (url, status, error) VALUES ($1, 'failed', $2)
         ON CONFLICT (url) DO UPDATE SET error = EXCLUDED.error, updated_at = now()`,
        [url, error],
      )
    },

    async list() {
      const { rows } = await pool.query(
        `SELECT d.url, d.title, d.status, d.error, count(c.id)::int AS chunks
         FROM documents d LEFT JOIN chunks c ON c.document_id = d.id
         GROUP BY d.id ORDER BY d.created_at`,
      )
      return rows
    },
  }
}
