import Link from "next/link";
import { connection } from "next/server";
import { getGrid, listMembers, type GridCell } from "@/db/queries";
import {
  addDays,
  endOfMonth,
  formatMonth,
  isValidDate,
  startOfMonth,
  startOfWeek,
  today,
  weekdayIndex,
  WEEKDAYS_SHORT,
} from "@/lib/dates";
import { DAY_STATUSES, isExcused, type DayStatus } from "@/lib/status";
import { MemberDot } from "@/components/member-badge";

export default async function TablePage({ searchParams }: PageProps<"/table">) {
  await connection();
  const sp = await searchParams;
  const view = sp.view === "month" ? "month" : "week";
  const now = today();
  const anchor = typeof sp.date === "string" && isValidDate(sp.date) ? sp.date : now;

  const from = view === "week" ? startOfWeek(anchor) : startOfMonth(anchor);
  const to = view === "week" ? addDays(from, 6) : endOfMonth(anchor);
  const prev = view === "week" ? addDays(from, -7) : startOfMonth(addDays(from, -1));
  const next = addDays(to, 1);

  const members = listMembers(true);
  const byId = new Map(members.map((m) => [m.id, m]));
  const { dates, rows, infos, extras, perMember } = getGrid(from, to);
  const href = (d: string, v = view) => `/table?view=${v}&date=${d}`;

  let dueTotal = 0;
  let doneTotal = 0;
  for (const r of rows) {
    r.cells.forEach((c, i) => {
      if (c.kind !== "due" || dates[i] > now) return;
      // Excused days (sickness etc.) only count what was actually done.
      dueTotal += isExcused(infos[i].status) ? c.done.length : c.slots;
      doneTotal += c.done.length;
    });
  }

  return (
    <main className="mx-auto max-w-5xl space-y-4 px-4 pt-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link href={href(prev)} className="btn-ghost px-3" aria-label="Назад">
            ←
          </Link>
          <h1 className="min-w-40 text-center text-lg font-semibold first-letter:uppercase">
            {view === "month" ? formatMonth(from) : `${from.slice(8)}.${from.slice(5, 7)} – ${to.slice(8)}.${to.slice(5, 7)}`}
          </h1>
          <Link href={href(next)} className="btn-ghost px-3" aria-label="Вперёд">
            →
          </Link>
        </div>
        <div className="flex rounded-xl border border-line bg-surface p-1 text-sm">
          {(["week", "month"] as const).map((v) => (
            <Link
              key={v}
              href={href(anchor, v)}
              className={`rounded-lg px-3 py-1 ${view === v ? "bg-fg text-bg" : "text-muted"}`}
            >
              {v === "week" ? "Неделя" : "Месяц"}
            </Link>
          ))}
        </div>
      </header>

      <div className="card overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-[1] min-w-36 bg-surface p-2 text-left font-medium text-muted">Дело</th>
              {dates.map((d, i) => (
                <th
                  key={d}
                  className={`min-w-10 p-1 text-center font-normal ${d === now ? "text-accent" : "text-muted"}`}
                >
                  <Link href={`/day/${d}`} className="block rounded-lg py-1 hover:bg-surface-2">
                    <div className="text-[10px] uppercase">{WEEKDAYS_SHORT[weekdayIndex(d)]}</div>
                    <div className={`font-semibold ${d === now ? "" : "text-fg"}`}>{Number(d.slice(8))}</div>
                    <div className="h-5 text-base leading-5" title={infos[i].comment || undefined}>
                      {DAY_STATUSES[infos[i].status].emoji || (infos[i].comment ? "💬" : "")}
                    </div>
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.chore.id} className="border-t border-line">
                <th
                  scope="row"
                  className={`sticky left-0 z-[1] bg-surface p-2 text-left font-normal ${row.chore.archived ? "text-muted" : ""}`}
                >
                  {row.chore.emoji} {row.chore.title}
                </th>
                {row.cells.map((cell, i) => (
                  <td key={dates[i]} className="p-1 text-center">
                    <Cell cell={cell} date={dates[i]} now={now} status={infos[i].status} byId={byId} />
                  </td>
                ))}
              </tr>
            ))}
            <tr className="border-t border-line">
              <th scope="row" className="sticky left-0 z-[1] bg-surface p-2 text-left font-normal text-muted">
                ➕ Доп. пункты
              </th>
              {extras.map((e, i) => (
                <td key={dates[i]} className="p-1 text-center text-xs tabular-nums text-muted">
                  {e.total ? `${e.done}/${e.total}` : ""}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="card p-4">
          <h2 className="text-sm font-medium text-muted">Выполнено за период</h2>
          <p className="mt-1 text-3xl font-semibold tabular-nums">
            {dueTotal ? Math.round((doneTotal / dueTotal) * 100) : 0}%
          </p>
          <p className="text-sm text-muted">
            {doneTotal} из {dueTotal} запланированных по сегодняшний день, без дней болезни/похмелья
          </p>
        </div>
        <div className="card p-4">
          <h2 className="text-sm font-medium text-muted">Кто сколько сделал</h2>
          <ul className="mt-2 space-y-1">
            {[...perMember.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([id, count]) => {
                const m = id === null ? undefined : byId.get(id);
                return (
                  <li key={id ?? "none"} className="flex items-center gap-2">
                    <MemberDot member={m} />
                    <span className="flex-1">{m?.name ?? "Без исполнителя"}</span>
                    <span className="tabular-nums font-medium">{count}</span>
                  </li>
                );
              })}
            {perMember.size === 0 && <li className="text-sm text-muted">Пока ничего не отмечено</li>}
          </ul>
        </div>
      </section>

      {infos.some((d) => d.comment || d.status !== "normal") && (
        <section className="card p-4">
          <h2 className="mb-2 text-sm font-medium text-muted">Заметки за период</h2>
          <ul className="space-y-2">
            {infos
              .filter((d) => d.comment || d.status !== "normal")
              .map((d) => (
                <li key={d.date} className="flex gap-3 text-sm">
                  <Link href={`/day/${d.date}`} className="w-12 shrink-0 tabular-nums text-accent">
                    {d.date.slice(8)}.{d.date.slice(5, 7)}
                  </Link>
                  <span className="min-w-0 flex-1 whitespace-pre-wrap">
                    {d.status !== "normal" && (
                      <span className="mr-1 rounded-md bg-excused px-1.5 py-0.5 text-xs">
                        {DAY_STATUSES[d.status].emoji} {DAY_STATUSES[d.status].label}
                      </span>
                    )}
                    {d.comment}
                  </span>
                </li>
              ))}
          </ul>
        </section>
      )}

      <Legend />
    </main>
  );
}

function Cell({
  cell,
  date,
  now,
  status,
  byId,
}: {
  cell: GridCell;
  date: string;
  now: string;
  status: DayStatus;
  byId: Map<number, import("@/db/queries").Member>;
}) {
  if (cell.kind === "not_due") return <span className="text-line">·</span>;
  const missing = cell.slots - cell.done.length;
  const past = date < now;
  const bg =
    missing > 0 && past ? (isExcused(status) ? "bg-excused" : "bg-miss") : "";
  return (
    <Link
      href={`/day/${date}`}
      className={`mx-auto flex min-h-8 w-full items-center justify-center gap-0.5 rounded-lg ${bg}`}
      title={missing > 0 && past ? (isExcused(status) ? DAY_STATUSES[status].label : "Пропущено") : undefined}
    >
      {cell.done.map((id, i) => (
        <MemberDot key={i} member={id === null ? undefined : byId.get(id)} size={18} />
      ))}
      {Array.from({ length: missing }, (_, i) => (
        <span key={`m${i}`} className="h-[18px] w-[18px] rounded-full border-2 border-dashed border-line" />
      ))}
    </Link>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      <span className="flex items-center gap-1">
        <span className="h-3 w-3 rounded bg-miss" /> пропущено
      </span>
      <span className="flex items-center gap-1">
        <span className="h-3 w-3 rounded bg-excused" /> уважительная причина (🤒 болезнь / 🥴 похмелье)
      </span>
      <span>💬 есть комментарий — наведите или откройте день</span>
    </div>
  );
}
