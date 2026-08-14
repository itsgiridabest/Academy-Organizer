import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;

const connectionString =
  process.env.NEON_DATABASE_URL ??
  process.env.DATABASE_URL ??
  process.env.DATABASE_URL_UNPOOLED ??
  process.env.POSTGRES_URL ??
  process.env.POSTGRES_PRISMA_URL ??
  process.env.POSTGRES_URL_NON_POOLING;

const postgresHost = process.env.POSTGRES_HOST;
const postgresDatabase = process.env.POSTGRES_DATABASE;
const postgresUser = process.env.POSTGRES_USER;
const postgresPassword = process.env.POSTGRES_PASSWORD;

if (
  !connectionString &&
  !(postgresHost && postgresDatabase && postgresUser && postgresPassword)
) {
  throw new Error(
    "A Postgres connection string must be set. Supported env vars: NEON_DATABASE_URL, DATABASE_URL, DATABASE_URL_UNPOOLED, POSTGRES_URL, POSTGRES_PRISMA_URL, POSTGRES_URL_NON_POOLING, or POSTGRES_HOST/POSTGRES_DATABASE/POSTGRES_USER/POSTGRES_PASSWORD.",
  );
}

const isNeon =
  connectionString?.includes("neon.tech") ?? postgresHost?.includes("neon.tech");

export const pool = new Pool({
  connectionString,
  host: connectionString ? undefined : postgresHost,
  database: connectionString ? undefined : postgresDatabase,
  user: connectionString ? undefined : postgresUser,
  password: connectionString ? undefined : postgresPassword,
  port: connectionString ? undefined : Number(process.env.POSTGRES_PORT ?? 5432),
  ssl: isNeon ? { rejectUnauthorized: false } : undefined,
  max: isNeon ? 3 : 10,
});

let schemaReady: Promise<void> | null = null;

export const db = drizzle(pool, { schema });

export async function ensureDatabaseReady() {
  schemaReady ??= ensureSchema();

  try {
    await schemaReady;
  } catch (err) {
    schemaReady = null;
    throw err;
  }
}

async function ensureSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS subjects (
      id serial PRIMARY KEY,
      name text NOT NULL,
      color text NOT NULL,
      teacher text,
      period text,
      created_at timestamp NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS assignments (
      id serial PRIMARY KEY,
      subject_id integer NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      title text NOT NULL,
      description text,
      due_date timestamp,
      priority text NOT NULL DEFAULT 'medium',
      status text NOT NULL DEFAULT 'pending',
      grade text,
      completed_at timestamp,
      canvas_course_id integer,
      canvas_assignment_id integer,
      submission_types text,
      created_at timestamp NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS notes (
      id serial PRIMARY KEY,
      subject_id integer NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      title text NOT NULL,
      content text NOT NULL,
      summary text,
      created_at timestamp NOT NULL DEFAULT now(),
      updated_at timestamp NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS flashcards (
      id serial PRIMARY KEY,
      subject_id integer NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      front text NOT NULL,
      back text NOT NULL,
      difficulty text NOT NULL DEFAULT 'medium',
      last_reviewed timestamp,
      created_at timestamp NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS study_sessions (
      id serial PRIMARY KEY,
      subject_id integer NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      duration_minutes integer NOT NULL,
      notes text,
      created_at timestamp NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id serial PRIMARY KEY,
      role text NOT NULL,
      content text NOT NULL,
      created_at timestamp NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS settings (
      id serial PRIMARY KEY,
      canvas_url text NOT NULL DEFAULT '',
      canvas_token text NOT NULL DEFAULT '',
      dashboard_style text NOT NULL DEFAULT 'default',
      theme text NOT NULL DEFAULT 'light',
      text_color text NOT NULL DEFAULT 'default',
      background text NOT NULL DEFAULT 'none',
      custom_background text NOT NULL DEFAULT '',
      background_fit text NOT NULL DEFAULT 'cover',
      background_position text NOT NULL DEFAULT 'center',
      auto_sync_enabled boolean NOT NULL DEFAULT true,
      last_sync_at text,
      updated_at timestamp NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS gpa_courses (
      id serial PRIMARY KEY,
      name text NOT NULL,
      grade text NOT NULL,
      credits real NOT NULL DEFAULT 1,
      type text NOT NULL DEFAULT 'regular',
      semester text NOT NULL DEFAULT 's1',
      created_at timestamp NOT NULL DEFAULT now()
    );

    ALTER TABLE subjects ADD COLUMN IF NOT EXISTS name text;
    ALTER TABLE subjects ADD COLUMN IF NOT EXISTS color text;
    ALTER TABLE subjects ADD COLUMN IF NOT EXISTS teacher text;
    ALTER TABLE subjects ADD COLUMN IF NOT EXISTS period text;
    ALTER TABLE subjects ADD COLUMN IF NOT EXISTS created_at timestamp NOT NULL DEFAULT now();

    ALTER TABLE assignments ADD COLUMN IF NOT EXISTS subject_id integer;
    ALTER TABLE assignments ADD COLUMN IF NOT EXISTS title text;
    ALTER TABLE assignments ADD COLUMN IF NOT EXISTS description text;
    ALTER TABLE assignments ADD COLUMN IF NOT EXISTS due_date timestamp;
    ALTER TABLE assignments ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'medium';
    ALTER TABLE assignments ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending';
    ALTER TABLE assignments ADD COLUMN IF NOT EXISTS grade text;
    ALTER TABLE assignments ADD COLUMN IF NOT EXISTS completed_at timestamp;
    ALTER TABLE assignments ADD COLUMN IF NOT EXISTS canvas_course_id integer;
    ALTER TABLE assignments ADD COLUMN IF NOT EXISTS canvas_assignment_id integer;
    ALTER TABLE assignments ADD COLUMN IF NOT EXISTS submission_types text;
    ALTER TABLE assignments ADD COLUMN IF NOT EXISTS created_at timestamp NOT NULL DEFAULT now();

    ALTER TABLE notes ADD COLUMN IF NOT EXISTS subject_id integer;
    ALTER TABLE notes ADD COLUMN IF NOT EXISTS title text;
    ALTER TABLE notes ADD COLUMN IF NOT EXISTS content text;
    ALTER TABLE notes ADD COLUMN IF NOT EXISTS summary text;
    ALTER TABLE notes ADD COLUMN IF NOT EXISTS created_at timestamp NOT NULL DEFAULT now();
    ALTER TABLE notes ADD COLUMN IF NOT EXISTS updated_at timestamp NOT NULL DEFAULT now();

    ALTER TABLE flashcards ADD COLUMN IF NOT EXISTS subject_id integer;
    ALTER TABLE flashcards ADD COLUMN IF NOT EXISTS front text;
    ALTER TABLE flashcards ADD COLUMN IF NOT EXISTS back text;
    ALTER TABLE flashcards ADD COLUMN IF NOT EXISTS difficulty text NOT NULL DEFAULT 'medium';
    ALTER TABLE flashcards ADD COLUMN IF NOT EXISTS last_reviewed timestamp;
    ALTER TABLE flashcards ADD COLUMN IF NOT EXISTS created_at timestamp NOT NULL DEFAULT now();

    ALTER TABLE study_sessions ADD COLUMN IF NOT EXISTS subject_id integer;
    ALTER TABLE study_sessions ADD COLUMN IF NOT EXISTS duration_minutes integer;
    ALTER TABLE study_sessions ADD COLUMN IF NOT EXISTS notes text;
    ALTER TABLE study_sessions ADD COLUMN IF NOT EXISTS created_at timestamp NOT NULL DEFAULT now();

    ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS role text;
    ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS content text;
    ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS created_at timestamp NOT NULL DEFAULT now();

    ALTER TABLE settings ADD COLUMN IF NOT EXISTS canvas_url text NOT NULL DEFAULT '';
    ALTER TABLE settings ADD COLUMN IF NOT EXISTS canvas_token text NOT NULL DEFAULT '';
    ALTER TABLE settings ADD COLUMN IF NOT EXISTS dashboard_style text NOT NULL DEFAULT 'default';
    ALTER TABLE settings ADD COLUMN IF NOT EXISTS theme text NOT NULL DEFAULT 'light';
    ALTER TABLE settings ADD COLUMN IF NOT EXISTS text_color text NOT NULL DEFAULT 'default';
    ALTER TABLE settings ADD COLUMN IF NOT EXISTS background text NOT NULL DEFAULT 'none';
    ALTER TABLE settings ADD COLUMN IF NOT EXISTS custom_background text NOT NULL DEFAULT '';
    ALTER TABLE settings ADD COLUMN IF NOT EXISTS background_fit text NOT NULL DEFAULT 'cover';
    ALTER TABLE settings ADD COLUMN IF NOT EXISTS background_position text NOT NULL DEFAULT 'center';
    ALTER TABLE settings ADD COLUMN IF NOT EXISTS auto_sync_enabled boolean NOT NULL DEFAULT true;
    ALTER TABLE settings ADD COLUMN IF NOT EXISTS last_sync_at text;
    ALTER TABLE settings ADD COLUMN IF NOT EXISTS updated_at timestamp NOT NULL DEFAULT now();

    ALTER TABLE gpa_courses ADD COLUMN IF NOT EXISTS name text;
    ALTER TABLE gpa_courses ADD COLUMN IF NOT EXISTS grade text;
    ALTER TABLE gpa_courses ADD COLUMN IF NOT EXISTS credits real NOT NULL DEFAULT 1;
    ALTER TABLE gpa_courses ADD COLUMN IF NOT EXISTS type text NOT NULL DEFAULT 'regular';
    ALTER TABLE gpa_courses ADD COLUMN IF NOT EXISTS semester text NOT NULL DEFAULT 's1';
    ALTER TABLE gpa_courses ADD COLUMN IF NOT EXISTS created_at timestamp NOT NULL DEFAULT now();
  `);
}

export * from "./schema";
