import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  addDayItem,
  deleteDayItem,
  setDayComment,
  setDayStatus,
  toggleChore,
  toggleDayItem,
} from "@/app/actions";
import { getDayList, listMembers, type Member } from "@/db/queries";
import { addDays, formatLong, isValidDate, today } from "@/lib/dates";
import { DAY_STATUSES, type DayStatus } from "@/lib/status";
import { MemberDot } from "@/components/member-badge";
import { SubmitButton } from "@/components/submit-button";

export default async function DayPage({ params }: PageProps<"/day/[date]">) {
  await connection();
  const { date } = await params;
  if (!isValidDate(date)) notFound();

  const members = listMembers();
  const { entries, items, info } = getDayList(date);
  const now = today();
  const total = entries.length + items.length;
  const done = entries.filter((e) => e.completion).length + items.filter((i) => i.done_at).length;
  const byId = new Map(members.map((m) => [m.id, m]));

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
      <header className="flex items-center justify-between gap-2">
        <Link href={`/day/${addDays(date, -1)}`} className="btn-ghost px-3" aria-label="Предыдущий день">
          ←
        </Link>
        <div className="text-center">
          <h1 className="text-lg font-semibold first-letter:uppercase">{formatLong(date)}</h1>
          {date === now ? (
            <p className="text-xs text-muted">Сегодня</p>
          ) : (
            <Link href={`/day/${now}`} className="text-xs text-accent underline">
              к сегодняшнему дню
            </Link>
          )}
        </div>
        <Link href={`/day/${addDays(date, 1)}`} className="btn-ghost px-3" aria-label="Следующий день">
          →
        </Link>
      </header>

      <section className="flex gap-2">
        {(Object.keys(DAY_STATUSES) as DayStatus[]).map((s) => {
          const active = info.status === s;
          return (
            <form key={s} action={setDayStatus.bind(null, date, s)} className="flex-1">
              <SubmitButton
                className={`btn w-full px-2 text-sm ${active ? "bg-fg text-bg" : "border border-line bg-surface text-muted"}`}
                aria-pressed={active}
              >
                {DAY_STATUSES[s].emoji} {DAY_STATUSES[s].label}
              </SubmitButton>
            </form>
          );
        })}
      </section>

      <section className="card p-4">
        <div className="flex items-baseline justify-between text-sm">
          <span className="font-medium">Выполнено</span>
          <span className="tabular-nums text-muted">
            {done} / {total}
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
          <div
            className="h-full rounded-full bg-accent transition-all"
            style={{ width: total ? `${(done / total) * 100}%` : "0%" }}
          />
        </div>
        {info.status !== "normal" && (
          <p className="mt-2 text-xs text-muted">
            {DAY_STATUSES[info.status].emoji} {DAY_STATUSES[info.status].label} — невыполненные дела не
            считаются пропуском
          </p>
        )}
      </section>

      <ul className="card divide-y divide-line">
        {entries.map(({ chore, slot, completion }) => {
          const doneBy = completion ? byId.get(completion.member_id ?? -1) : undefined;
          const checkMember = completion ? completion.member_id : chore.default_member_id;
          return (
            <Row
              key={`${chore.id}-${slot}`}
              title={`${chore.emoji} ${chore.title}${chore.times_per_day > 1 ? ` · ${slot + 1}/${chore.times_per_day}` : ""}`}
              done={!!completion}
              doneBy={doneBy}
              members={members}
              toggle={(memberId) => toggleChore.bind(null, date, chore.id, slot, memberId)}
              checkMember={checkMember}
            />
          );
        })}
        {items.map((item) => (
          <Row
            key={`item-${item.id}`}
            title={item.title}
            done={!!item.done_at}
            doneBy={item.done_at ? byId.get(item.member_id ?? -1) : undefined}
            members={members}
            toggle={(memberId) => toggleDayItem.bind(null, item.id, memberId)}
            checkMember={item.member_id}
            onDelete={deleteDayItem.bind(null, item.id)}
          />
        ))}
        {total === 0 && <li className="p-4 text-sm text-muted">На этот день дел нет.</li>}
        <li className="p-3">
          <form action={addDayItem.bind(null, date)} className="flex gap-2">
            <input name="title" placeholder="Добавить пункт на этот день…" className="input" required maxLength={200} />
            <SubmitButton className="btn-primary px-4">+</SubmitButton>
          </form>
        </li>
      </ul>

      <section className="card p-4">
        <form action={setDayComment.bind(null, date)} className="space-y-2" key={info.comment}>
          <label htmlFor="comment" className="text-sm font-medium">
            💬 Комментарий к дню
          </label>
          <textarea
            id="comment"
            name="comment"
            defaultValue={info.comment}
            rows={3}
            maxLength={2000}
            placeholder="Как прошёл день, что пошло не так…"
            className="input resize-y"
          />
          <div className="flex justify-end">
            <SubmitButton className="btn-ghost text-sm">Сохранить</SubmitButton>
          </div>
        </form>
      </section>
    </main>
  );
}

function Row(props: {
  title: string;
  done: boolean;
  doneBy?: Member;
  members: Member[];
  checkMember: number | null;
  toggle: (memberId: number | null) => () => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const { title, done, doneBy, members, checkMember, toggle, onDelete } = props;
  return (
    <li className="flex items-center gap-3 p-3">
      <form action={toggle(checkMember)}>
        <SubmitButton
          aria-label={done ? "Отменить выполнение" : "Отметить выполненным"}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition ${
            done ? "border-transparent" : "border-line bg-surface"
          }`}
        >
          {done && <MemberDot member={doneBy} size={36} />}
        </SubmitButton>
      </form>
      <div className="min-w-0 flex-1">
        <p className={`truncate ${done ? "text-muted line-through" : ""}`}>{title}</p>
        {members.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {members.map((m) => {
              const active = done && doneBy?.id === m.id;
              return (
                <form key={m.id} action={toggle(m.id)}>
                  <SubmitButton
                    className={`rounded-full border px-2 py-0.5 text-xs transition ${
                      active ? "border-transparent text-white" : "border-line text-muted"
                    }`}
                    style={active ? { background: m.color } : undefined}
                  >
                    {m.emoji} {m.name}
                  </SubmitButton>
                </form>
              );
            })}
          </div>
        )}
      </div>
      {onDelete && (
        <form action={onDelete}>
          <SubmitButton className="px-2 text-muted hover:text-danger" aria-label="Удалить пункт">
            ×
          </SubmitButton>
        </form>
      )}
    </li>
  );
}
