import type pg from "pg"
import pgvector from "pgvector/pg"
import type { FindChunks } from "../../application/ports"

// Reciprocal Rank Fusion: each search gives a chunk 1 / (60 + its position),
// and the two numbers are added. Only positions count, so the two searches
// don't need comparable scores.
const SQL = `
  WITH question AS (
    -- Match ANY word. By default a chunk would need ALL of them.
    SELECT replace(plainto_tsquery('english', $2)::text, '&', '|')::tsquery AS words
  ),
  by_meaning AS (
    SELECT id, row_number() OVER (ORDER BY distance) AS rank
    FROM (
      SELECT id, embedding <=> $1::vector AS distance
      FROM chunks
      WHERE $3::text <> 'text'
      ORDER BY distance
      LIMIT 20
    ) nearest
  ),
  by_words AS (
    SELECT id, row_number() OVER (ORDER BY relevance DESC, id) AS rank
    FROM (
      SELECT c.id, ts_rank_cd(c.fts, q.words) AS relevance
      FROM chunks c, question q
      WHERE $3::text <> 'vector' AND c.fts @@ q.words
      ORDER BY relevance DESC, c.id
      LIMIT 20
    ) matching
  )
  SELECT d.url, d.title, c.heading_path AS "headingPath", c.content,
         (coalesce(1.0 / (60 + m.rank), 0) + coalesce(1.0 / (60 + w.rank), 0))::float AS score
  FROM by_meaning m
  FULL OUTER JOIN by_words w USING (id)
  JOIN chunks c USING (id)
  JOIN documents d ON d.id = c.document_id
  ORDER BY score DESC, c.id
  LIMIT $4
`

export function createFindChunks(pool: pg.Pool): FindChunks {
  return async ({ text, embedding, mode, limit }) => {
    const vector = embedding && pgvector.toSql(embedding)
    const { rows } = await pool.query(SQL, [vector, text, mode, limit])
    return rows
  }
}
