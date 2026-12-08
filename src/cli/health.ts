import { Pool } from "pg";

const pool = new Pool({ connectionTimeoutMillis: 3_000 });

try {
  const { rows } = await pool.query<{ database: string }>(
    "SELECT current_database() AS database",
  );
  console.log(`PostgreSQL OK: ${rows[0].database}`);

  const { rows: vectorRows } = await pool.query<{
    current_database: string;
    default_version: string;
    installed_version: string | null;
  }>(
    `SELECT current_database(), default_version, installed_version
      FROM pg_available_extensions
      WHERE name = 'vector';`,
  );

  const status = vectorRows[0] !== undefined && vectorRows[0].installed_version !== null ? true : false;
  if (status) {
    console.log(`Vector Extension Status: installed (version: ${vectorRows[0].installed_version})`);
    process.exitCode = 0;
  } else {
    console.error(`Vector Extension Status: not installed`);
    process.exitCode = 1;
  }

} finally {
  await pool.end();
}