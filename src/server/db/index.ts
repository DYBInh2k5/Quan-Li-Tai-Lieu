import { Pool, type QueryResult, type QueryResultRow } from 'pg';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';

let pool: Pool | null = null;
let initialized = false;
let initPromise: Promise<void> | null = null;

export function getPool(): Pool {
  if (!pool) {
    if (!env.databaseUrl) {
      throw new Error(
        'DATABASE_URL chưa được cấu hình. Hãy thêm DATABASE_URL (PostgreSQL/Neon) vào file .env hoặc Environment Variables trên Vercel.'
      );
    }
    pool = new Pool({
      connectionString: env.databaseUrl,
      ssl: env.databaseUrl.includes('localhost') || env.databaseUrl.includes('127.0.0.1')
        ? false
        : { rejectUnauthorized: false },
      max: 10,
    });
  }
  return pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  await ensureSchema();
  return getPool().query<T>(text, params);
}

export async function ensureSchema(): Promise<void> {
  if (initialized) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const db = getPool();

    await db.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'student',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        last_login TIMESTAMPTZ
      );

      CREATE TABLE IF NOT EXISTS documents (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'other',
        description TEXT,
        file_name TEXT NOT NULL,
        file_url TEXT NOT NULL,
        file_size BIGINT NOT NULL DEFAULT 0,
        mime_type TEXT,
        uploaded_by TEXT,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        tags TEXT NOT NULL DEFAULT '[]',
        is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
        download_count INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS assignments (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        student_name TEXT NOT NULL,
        student_email TEXT,
        file_name TEXT NOT NULL,
        file_url TEXT NOT NULL,
        file_size BIGINT NOT NULL DEFAULT 0,
        note TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        grade DOUBLE PRECISION,
        feedback TEXT,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        submit_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        graded_date TIMESTAMPTZ,
        graded_by TEXT
      );

      CREATE TABLE IF NOT EXISTS deadlines (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        deadline_date TIMESTAMPTZ NOT NULL,
        type TEXT NOT NULL DEFAULT 'deadline',
        status TEXT NOT NULL DEFAULT 'upcoming',
        priority TEXT NOT NULL DEFAULT 'normal',
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        completed_at TIMESTAMPTZ
      );

      CREATE TABLE IF NOT EXISTS notes (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        content TEXT NOT NULL DEFAULT '',
        color TEXT NOT NULL DEFAULT 'slate',
        is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS todos (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        completed BOOLEAN NOT NULL DEFAULT FALSE,
        priority TEXT NOT NULL DEFAULT 'normal',
        due_date TIMESTAMPTZ,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS activity_logs (
        id SERIAL PRIMARY KEY,
        action TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id INTEGER,
        entity_title TEXT,
        user_name TEXT,
        details TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS comments (
        id SERIAL PRIMARY KEY,
        entity_type TEXT NOT NULL,
        entity_id INTEGER NOT NULL,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        user_name TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const existingAdmin = await db.query<{ count: string }>(
      'SELECT COUNT(*)::text AS count FROM users'
    );
    if (Number(existingAdmin.rows[0]?.count ?? 0) === 0) {
      const hash = await bcrypt.hash('admin123', 10);
      await db.query(
        `INSERT INTO users (username, email, password_hash, full_name, role)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (username) DO NOTHING`,
        ['admin', 'admin@example.com', hash, 'Quản trị viên', 'admin']
      );
    }

    initialized = true;
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}
