import "server-only";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { migrate } from "./migrations";

const DB_PATH = process.env.DATABASE_PATH || "./data/app.db";

const globalForDb = globalThis as unknown as { __db?: DatabaseSync };

function open(): DatabaseSync {
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  migrate(db);
  return db;
}

export function getDb(): DatabaseSync {
  globalForDb.__db ??= open();
  return globalForDb.__db;
}
