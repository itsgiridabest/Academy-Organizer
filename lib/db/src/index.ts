import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;

const connectionString = process.env.NEON_DATABASE_URL ?? process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("NEON_DATABASE_URL or DATABASE_URL must be set.");
}

const isNeon = connectionString.includes("neon.tech");

export const pool = new Pool({
  connectionString,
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
  `);
}

export * from "./schema";
