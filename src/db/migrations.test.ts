import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { MIGRATIONS, migrate } from "./migrations";
import { PRESETS } from "./presets";

type Row = Record<string, unknown>;

function v1WithOldSeed() {
  const db = new DatabaseSync(":memory:");
  db.exec(MIGRATIONS[0] as string);
  db.exec("PRAGMA user_version = 1");
  const ins = db.prepare(
    "INSERT INTO chores (title, emoji, schedule_type, start_date, times_per_day) VALUES (?, '', 'daily', '2026-09-01', ?)",
  );
  ins.run("Прогулка с собакой", 2);
  ins.run("Приготовить завтрак", 1);
  ins.run("Помыть пол", 1);
  db.exec("INSERT INTO members (name) VALUES ('Аня'), ('Вадим')");
  db.exec(`INSERT INTO completions (date, chore_id, slot, member_id) VALUES
    ('2026-09-28', 1, 0, 1), ('2026-09-28', 1, 1, 2), ('2026-09-28', 2, 0, 1)`);
  return db;
}

describe("migrations", () => {
  it("fresh database gets all presets, suggestions disabled", () => {
    const db = new DatabaseSync(":memory:");
    migrate(db);
    const rows = db.prepare("SELECT title, archived FROM chores ORDER BY sort").all() as Row[];
    expect(rows.map((r) => r.title)).toEqual(PRESETS.map((p) => p.title));
    expect(rows.filter((r) => !r.archived)).toHaveLength(PRESETS.filter((p) => p.enabled).length);
  });

  it("upgrades the old 3-chore seed keeping history", () => {
    const db = v1WithOldSeed();
    migrate(db);
    const titles = (db.prepare("SELECT title FROM chores").all() as Row[]).map((r) => r.title);
    expect(titles).not.toContain("Прогулка с собакой");
    expect(titles.filter((t) => t === "Завтрак")).toHaveLength(1);
    expect(titles.filter((t) => t === "Влажная уборка")).toHaveLength(1);

    const done = db
      .prepare(
        `SELECT ch.title, m.name FROM completions c JOIN chores ch ON ch.id = c.chore_id
         JOIN members m ON m.id = c.member_id ORDER BY ch.sort`,
      )
      .all() as Row[];
    expect(done.map((r) => `${r.title}:${r.name}`)).toEqual([
      "Утренняя прогулка с собакой:Аня",
      "Завтрак:Аня",
      "Вечерняя прогулка с собакой:Вадим",
    ]);
  });

  it("is idempotent", () => {
    const db = new DatabaseSync(":memory:");
    migrate(db);
    migrate(db);
    const { n } = db.prepare("SELECT COUNT(*) n FROM chores").get() as { n: number };
    expect(n).toBe(PRESETS.length);
  });
});
