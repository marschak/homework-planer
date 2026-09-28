import type { DatabaseSync } from "node:sqlite";
import { today } from "@/lib/dates";
import { PRESETS, weekdayMask } from "./presets";

type Migration = string | ((db: DatabaseSync) => void);

// Append-only list; index + 1 is stored in PRAGMA user_version.
export const MIGRATIONS: Migration[] = [
  `
  CREATE TABLE members (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#6366f1',
    emoji TEXT NOT NULL DEFAULT '',
    archived INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE chores (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    emoji TEXT NOT NULL DEFAULT '',
    schedule_type TEXT NOT NULL CHECK (schedule_type IN ('daily','weekdays','interval')),
    weekdays INTEGER NOT NULL DEFAULT 127,
    interval_days INTEGER NOT NULL DEFAULT 1,
    start_date TEXT NOT NULL,
    times_per_day INTEGER NOT NULL DEFAULT 1,
    default_member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
    sort INTEGER NOT NULL DEFAULT 0,
    archived INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE completions (
    id INTEGER PRIMARY KEY,
    date TEXT NOT NULL,
    chore_id INTEGER NOT NULL REFERENCES chores(id) ON DELETE CASCADE,
    slot INTEGER NOT NULL DEFAULT 0,
    member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
    done_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (date, chore_id, slot)
  );
  CREATE INDEX completions_date ON completions(date);
  CREATE TABLE day_items (
    id INTEGER PRIMARY KEY,
    date TEXT NOT NULL,
    title TEXT NOT NULL,
    member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
    done_at TEXT
  );
  CREATE INDEX day_items_date ON day_items(date);
  CREATE TABLE days (
    date TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'normal',
    comment TEXT NOT NULL DEFAULT ''
  );
  `,
  applyPresets,
];

export function migrate(db: DatabaseSync) {
  const { user_version } = db.prepare("PRAGMA user_version").get() as { user_version: number };
  for (let v = user_version; v < MIGRATIONS.length; v++) {
    db.exec("BEGIN");
    try {
      const m = MIGRATIONS[v];
      if (typeof m === "string") db.exec(m);
      else m(db);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
}

/**
 * Replaces the first 3-chore seed with the full preset list.
 * Old seed chores are renamed (keeping their history) or disabled.
 */
function applyPresets(db: DatabaseSync) {
  // The combined walk (2x a day) was split into morning/evening chores; its history is moved
  // over after presets are inserted, see moveWalkHistory().
  db.prepare("UPDATE chores SET archived = 1 WHERE title = 'Прогулка с собакой'").run();
  db.prepare("UPDATE chores SET title = 'Завтрак' WHERE title = 'Приготовить завтрак'").run();
  db.prepare(
    "UPDATE chores SET title = 'Влажная уборка', emoji = '🧽' WHERE title = 'Помыть пол'",
  ).run();

  const find = db.prepare("SELECT id FROM chores WHERE title = ?");
  const setSort = db.prepare("UPDATE chores SET sort = ? WHERE id = ?");
  const insert = db.prepare(
    `INSERT INTO chores (title, emoji, schedule_type, weekdays, interval_days, start_date, times_per_day, sort, archived)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  );
  const start = today();
  PRESETS.forEach((p, i) => {
    const existing = find.get(p.title) as { id: number } | undefined;
    if (existing) {
      setSort.run(i + 1, existing.id);
    } else {
      insert.run(
        p.title,
        p.emoji,
        p.schedule_type,
        weekdayMask(p.days),
        p.interval_days ?? 1,
        start,
        i + 1,
        p.enabled ? 0 : 1,
      );
    }
  });
  moveWalkHistory(db);
}

function moveWalkHistory(db: DatabaseSync) {
  const id = (title: string) =>
    (db.prepare("SELECT id FROM chores WHERE title = ?").get(title) as { id: number } | undefined)?.id;
  const old = id("Прогулка с собакой");
  const morning = id("Утренняя прогулка с собакой");
  const evening = id("Вечерняя прогулка с собакой");
  if (!old || !morning || !evening) return;
  const move = db.prepare(
    "UPDATE OR IGNORE completions SET chore_id = ?, slot = 0 WHERE chore_id = ? AND slot = ?",
  );
  move.run(morning, old, 0);
  move.run(evening, old, 1);
  db.prepare(
    "DELETE FROM chores WHERE id = ? AND id NOT IN (SELECT chore_id FROM completions)",
  ).run(old);
}
