import "server-only";
import { getDb } from "./index";
import { dateRange } from "@/lib/dates";
import { isDue, type ScheduleType } from "@/lib/schedule";
import { isDayStatus, type DayStatus } from "@/lib/status";

export interface Member {
  id: number;
  name: string;
  color: string;
  emoji: string;
  archived: number;
}

export interface Chore {
  id: number;
  title: string;
  emoji: string;
  schedule_type: ScheduleType;
  weekdays: number;
  interval_days: number;
  start_date: string;
  times_per_day: number;
  default_member_id: number | null;
  sort: number;
  archived: number;
}

export interface Completion {
  id: number;
  date: string;
  chore_id: number;
  slot: number;
  member_id: number | null;
}

export interface DayItem {
  id: number;
  date: string;
  title: string;
  member_id: number | null;
  done_at: string | null;
}

export interface DayInfo {
  date: string;
  status: DayStatus;
  comment: string;
}

export function listMembers(includeArchived = false): Member[] {
  const sql = includeArchived
    ? "SELECT * FROM members ORDER BY archived, id"
    : "SELECT * FROM members WHERE archived = 0 ORDER BY id";
  return getDb().prepare(sql).all() as unknown as Member[];
}

export function listChores(includeArchived = false): Chore[] {
  const sql = includeArchived
    ? "SELECT * FROM chores ORDER BY archived, sort, id"
    : "SELECT * FROM chores WHERE archived = 0 ORDER BY sort, id";
  return getDb().prepare(sql).all() as unknown as Chore[];
}

export function getChore(id: number): Chore | undefined {
  return getDb().prepare("SELECT * FROM chores WHERE id = ?").get(id) as unknown as
    | Chore
    | undefined;
}

function completionsBetween(from: string, to: string): Completion[] {
  return getDb()
    .prepare("SELECT id, date, chore_id, slot, member_id FROM completions WHERE date BETWEEN ? AND ?")
    .all(from, to) as unknown as Completion[];
}

function dayItemsBetween(from: string, to: string): DayItem[] {
  return getDb()
    .prepare("SELECT * FROM day_items WHERE date BETWEEN ? AND ? ORDER BY id")
    .all(from, to) as unknown as DayItem[];
}

function daysBetween(from: string, to: string): Map<string, DayInfo> {
  const rows = getDb()
    .prepare("SELECT date, status, comment FROM days WHERE date BETWEEN ? AND ?")
    .all(from, to) as unknown as { date: string; status: string; comment: string }[];
  return new Map(
    rows.map((r) => [
      r.date,
      { date: r.date, status: isDayStatus(r.status) ? r.status : "normal", comment: r.comment },
    ]),
  );
}

export function getDayInfo(date: string): DayInfo {
  return daysBetween(date, date).get(date) ?? { date, status: "normal", comment: "" };
}

export interface DayEntry {
  chore: Chore;
  slot: number;
  completion: Completion | null;
}

export function getDayList(date: string) {
  const chores = listChores().filter((c) => isDue(c, date));
  const done = completionsBetween(date, date);
  const entries: DayEntry[] = [];
  for (const chore of chores) {
    for (let slot = 0; slot < chore.times_per_day; slot++) {
      entries.push({
        chore,
        slot,
        completion: done.find((c) => c.chore_id === chore.id && c.slot === slot) ?? null,
      });
    }
  }
  return { entries, items: dayItemsBetween(date, date), info: getDayInfo(date) };
}

export type GridCell =
  | { kind: "not_due" }
  | { kind: "due"; slots: number; done: (number | null)[] }; // member ids of completed slots

export interface GridRow {
  chore: Chore;
  cells: GridCell[];
}

export function getGrid(from: string, to: string) {
  const dates = dateRange(from, to);
  const completions = completionsBetween(from, to);
  const days = daysBetween(from, to);
  const items = dayItemsBetween(from, to);

  // Archived chores still show if they have completions in range.
  const withHistory = new Set(completions.map((c) => c.chore_id));
  const chores = listChores(true).filter((c) => !c.archived || withHistory.has(c.id));

  const rows: GridRow[] = chores.map((chore) => ({
    chore,
    cells: dates.map((date): GridCell => {
      const done = completions
        .filter((c) => c.chore_id === chore.id && c.date === date)
        .map((c) => c.member_id);
      if (!chore.archived && isDue(chore, date)) {
        return { kind: "due", slots: chore.times_per_day, done };
      }
      return done.length ? { kind: "due", slots: done.length, done } : { kind: "not_due" };
    }),
  }));

  const infos = dates.map((d) => days.get(d) ?? { date: d, status: "normal" as const, comment: "" });
  const extras = dates.map((d) => {
    const list = items.filter((i) => i.date === d);
    return { total: list.length, done: list.filter((i) => i.done_at).length };
  });

  const perMember = new Map<number | null, number>();
  for (const c of completions) perMember.set(c.member_id, (perMember.get(c.member_id) ?? 0) + 1);
  for (const i of items) {
    if (i.done_at) perMember.set(i.member_id, (perMember.get(i.member_id) ?? 0) + 1);
  }

  return { dates, rows, infos, extras, perMember };
}
