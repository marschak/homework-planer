"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { getChore } from "@/db/queries";
import { SESSION_COOKIE, SESSION_MAX_AGE, createSessionToken, verifySessionToken } from "@/lib/auth";
import { isValidDate, today } from "@/lib/dates";
import { isDayStatus } from "@/lib/status";
import type { ScheduleType } from "@/lib/schedule";

async function requireAuth() {
  const store = await cookies();
  if (!(await verifySessionToken(store.get(SESSION_COOKIE)?.value))) redirect("/login");
}

function str(fd: FormData, key: string, max = 200): string {
  return String(fd.get(key) ?? "").trim().slice(0, max);
}

function int(fd: FormData, key: string, fallback: number, min = 0, max = 1000): number {
  const n = Number.parseInt(String(fd.get(key) ?? ""), 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

function optionalMember(fd: FormData, key: string): number | null {
  const n = Number.parseInt(String(fd.get(key) ?? ""), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function validDate(s: string): string {
  if (!isValidDate(s)) throw new Error("Bad date");
  return s;
}

function refresh() {
  revalidatePath("/", "layout");
}

// ---------- auth ----------

export async function login(_: string | null, fd: FormData): Promise<string | null> {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return "ADMIN_PASSWORD не задан на сервере";
  const hash = (s: string) => createHash("sha256").update(s).digest();
  if (!timingSafeEqual(hash(String(fd.get("password") ?? "")), hash(expected))) {
    await new Promise((r) => setTimeout(r, 800));
    return "Неверный пароль";
  }
  const store = await cookies();
  store.set(SESSION_COOKIE, await createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIE !== "1",
    maxAge: SESSION_MAX_AGE,
    path: "/",
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

// ---------- day ----------

export async function toggleChore(date: string, choreId: number, slot: number, memberId: number | null) {
  await requireAuth();
  validDate(date);
  const db = getDb();
  const existing = db
    .prepare("SELECT id, member_id FROM completions WHERE date = ? AND chore_id = ? AND slot = ?")
    .get(date, choreId, slot) as { id: number; member_id: number | null } | undefined;

  if (existing && existing.member_id === memberId) {
    db.prepare("DELETE FROM completions WHERE id = ?").run(existing.id);
  } else if (existing) {
    db.prepare("UPDATE completions SET member_id = ? WHERE id = ?").run(memberId, existing.id);
  } else {
    if (!getChore(choreId)) throw new Error("Unknown chore");
    db.prepare("INSERT INTO completions (date, chore_id, slot, member_id) VALUES (?, ?, ?, ?)").run(
      date,
      choreId,
      slot,
      memberId,
    );
  }
  refresh();
}

export async function addDayItem(date: string, fd: FormData) {
  await requireAuth();
  const title = str(fd, "title");
  if (!title) return;
  getDb().prepare("INSERT INTO day_items (date, title) VALUES (?, ?)").run(validDate(date), title);
  refresh();
}

export async function toggleDayItem(id: number, memberId: number | null) {
  await requireAuth();
  const db = getDb();
  const item = db.prepare("SELECT member_id, done_at FROM day_items WHERE id = ?").get(id) as
    | { member_id: number | null; done_at: string | null }
    | undefined;
  if (!item) return;
  if (item.done_at && item.member_id === memberId) {
    db.prepare("UPDATE day_items SET done_at = NULL, member_id = NULL WHERE id = ?").run(id);
  } else {
    db.prepare("UPDATE day_items SET done_at = datetime('now'), member_id = ? WHERE id = ?").run(memberId, id);
  }
  refresh();
}

export async function deleteDayItem(id: number) {
  await requireAuth();
  getDb().prepare("DELETE FROM day_items WHERE id = ?").run(id);
  refresh();
}

export async function setDayStatus(date: string, status: string) {
  await requireAuth();
  if (!isDayStatus(status)) throw new Error("Bad status");
  getDb()
    .prepare(
      `INSERT INTO days (date, status) VALUES (?, ?)
       ON CONFLICT(date) DO UPDATE SET status = excluded.status`,
    )
    .run(validDate(date), status);
  refresh();
}

export async function setDayComment(date: string, fd: FormData) {
  await requireAuth();
  getDb()
    .prepare(
      `INSERT INTO days (date, comment) VALUES (?, ?)
       ON CONFLICT(date) DO UPDATE SET comment = excluded.comment`,
    )
    .run(validDate(date), str(fd, "comment", 2000));
  refresh();
}

// ---------- chores ----------

function choreFields(fd: FormData) {
  const type = str(fd, "schedule_type") as ScheduleType;
  const schedule_type: ScheduleType = ["daily", "weekdays", "interval"].includes(type) ? type : "daily";
  const weekdays = fd.getAll("weekdays").reduce<number>((m, v) => {
    const i = Number(v);
    return i >= 0 && i <= 6 ? m | (1 << i) : m;
  }, 0);
  const start = str(fd, "start_date");
  return {
    title: str(fd, "title") || "Без названия",
    emoji: str(fd, "emoji", 16),
    schedule_type,
    weekdays: weekdays || 127,
    interval_days: int(fd, "interval_days", 1, 1, 365),
    start_date: isValidDate(start) ? start : today(),
    times_per_day: int(fd, "times_per_day", 1, 1, 10),
    default_member_id: optionalMember(fd, "default_member_id"),
  };
}

export async function createChore(fd: FormData) {
  await requireAuth();
  const f = choreFields(fd);
  getDb()
    .prepare(
      `INSERT INTO chores (title, emoji, schedule_type, weekdays, interval_days, start_date, times_per_day, default_member_id, sort)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort), 0) + 1 FROM chores))`,
    )
    .run(f.title, f.emoji, f.schedule_type, f.weekdays, f.interval_days, f.start_date, f.times_per_day, f.default_member_id);
  refresh();
}

export async function updateChore(id: number, fd: FormData) {
  await requireAuth();
  const f = choreFields(fd);
  getDb()
    .prepare(
      `UPDATE chores SET title = ?, emoji = ?, schedule_type = ?, weekdays = ?, interval_days = ?,
       start_date = ?, times_per_day = ?, default_member_id = ? WHERE id = ?`,
    )
    .run(f.title, f.emoji, f.schedule_type, f.weekdays, f.interval_days, f.start_date, f.times_per_day, f.default_member_id, id);
  refresh();
}

export async function setChoreArchived(id: number, archived: boolean) {
  await requireAuth();
  getDb().prepare("UPDATE chores SET archived = ? WHERE id = ?").run(archived ? 1 : 0, id);
  refresh();
}

// ---------- members ----------

function memberFields(fd: FormData) {
  const color = str(fd, "color", 7);
  return {
    name: str(fd, "name", 40) || "Без имени",
    emoji: str(fd, "emoji", 16),
    color: /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#6366f1",
  };
}

export async function createMember(fd: FormData) {
  await requireAuth();
  const f = memberFields(fd);
  getDb().prepare("INSERT INTO members (name, emoji, color) VALUES (?, ?, ?)").run(f.name, f.emoji, f.color);
  refresh();
}

export async function updateMember(id: number, fd: FormData) {
  await requireAuth();
  const f = memberFields(fd);
  getDb().prepare("UPDATE members SET name = ?, emoji = ?, color = ? WHERE id = ?").run(f.name, f.emoji, f.color, id);
  refresh();
}

export async function setMemberArchived(id: number, archived: boolean) {
  await requireAuth();
  getDb().prepare("UPDATE members SET archived = ? WHERE id = ?").run(archived ? 1 : 0, id);
  refresh();
}
