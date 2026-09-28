import { connection } from "next/server";
import { createChore, setChoreArchived, updateChore } from "@/app/actions";
import { listChores, listMembers, type Chore, type Member } from "@/db/queries";
import { today, WEEKDAYS_SHORT } from "@/lib/dates";
import { describeSchedule } from "@/lib/schedule";
import { SubmitButton } from "@/components/submit-button";

export default async function ChoresPage() {
  await connection();
  const chores = listChores(true);
  const members = listMembers();
  const active = chores.filter((c) => !c.archived);
  const archived = chores.filter((c) => c.archived);

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
      <div>
        <h1 className="text-lg font-semibold">Домашние дела</h1>
        <p className="text-sm text-muted">
          Переключателем включайте и отключайте дела, нажмите на дело, чтобы изменить расписание.
        </p>
      </div>

      <ul className="card divide-y divide-line">
        {active.map((c) => (
          <ChoreItem key={c.id} chore={c} members={members} />
        ))}
        {active.length === 0 && <li className="p-4 text-sm text-muted">Все дела отключены.</li>}
      </ul>

      {archived.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-medium text-muted">Отключены · {archived.length}</h2>
          <ul className="card divide-y divide-line">
            {archived.map((c) => (
              <ChoreItem key={c.id} chore={c} members={members} />
            ))}
          </ul>
        </section>
      )}

      <section className="card p-4">
        <h2 className="mb-3 font-medium">Своё дело</h2>
        <ChoreForm members={members} action={createChore} submit="Добавить" />
      </section>
    </main>
  );
}

function ChoreItem({ chore: c, members }: { chore: Chore; members: Member[] }) {
  const enabled = !c.archived;
  return (
    <li className="flex items-start gap-2 p-1">
      <details className="min-w-0 flex-1">
        <summary className={`flex cursor-pointer list-none items-center gap-3 rounded-xl p-2 ${enabled ? "" : "opacity-50"}`}>
          <span className="w-7 text-center text-xl">{c.emoji || "•"}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate">{c.title}</span>
            <span className="text-xs text-muted">{describeSchedule(c)}</span>
          </span>
        </summary>
        <div className="p-2 pt-1">
          <ChoreForm chore={c} members={members} action={updateChore.bind(null, c.id)} submit="Сохранить" />
        </div>
      </details>
      <form action={setChoreArchived.bind(null, c.id, enabled)} className="p-2">
        <SubmitButton
          role="switch"
          aria-checked={enabled}
          aria-label={enabled ? `Отключить «${c.title}»` : `Включить «${c.title}»`}
          className={`relative mt-1 h-7 w-12 rounded-full transition ${enabled ? "bg-accent" : "bg-surface-2 ring-1 ring-line"}`}
        >
          <span
            className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${enabled ? "left-6" : "left-1"}`}
          />
        </SubmitButton>
      </form>
    </li>
  );
}

function ChoreForm({
  chore,
  members,
  action,
  submit,
}: {
  chore?: Chore;
  members: Member[];
  action: (fd: FormData) => Promise<void>;
  submit: string;
}) {
  const c = chore;
  return (
    <form action={action} className="space-y-3">
      <div className="flex gap-2">
        <input name="emoji" defaultValue={c?.emoji} placeholder="🧺" className="input w-16 text-center" maxLength={16} />
        <input name="title" defaultValue={c?.title} placeholder="Название" required className="input" maxLength={200} />
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm text-muted">Как часто</legend>
        <select name="schedule_type" defaultValue={c?.schedule_type ?? "daily"} className="input">
          <option value="daily">Каждый день</option>
          <option value="weekdays">По дням недели</option>
          <option value="interval">Раз в N дней</option>
        </select>
        <div className="flex flex-wrap gap-1">
          {WEEKDAYS_SHORT.map((d, i) => (
            <label key={d} className="flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-sm has-[:checked]:bg-surface-2">
              <input
                type="checkbox"
                name="weekdays"
                value={i}
                defaultChecked={c ? (c.weekdays & (1 << i)) !== 0 : true}
              />
              {d}
            </label>
          ))}
        </div>
        <p className="text-xs text-muted">Дни недели учитываются для «По дням недели», интервал — для «Раз в N дней».</p>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-sm">
            <span className="text-muted">Интервал, дней</span>
            <input name="interval_days" type="number" min={1} max={365} defaultValue={c?.interval_days ?? 1} className="input" />
          </label>
          <label className="text-sm">
            <span className="text-muted">Начиная с</span>
            <input name="start_date" type="date" defaultValue={c?.start_date ?? today()} className="input" />
          </label>
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm">
          <span className="text-muted">Раз в день</span>
          <input name="times_per_day" type="number" min={1} max={10} defaultValue={c?.times_per_day ?? 1} className="input" />
        </label>
        <label className="text-sm">
          <span className="text-muted">Обычно делает</span>
          <select name="default_member_id" defaultValue={c?.default_member_id ?? ""} className="input">
            <option value="">—</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.emoji} {m.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <SubmitButton className="btn-primary w-full">{submit}</SubmitButton>
    </form>
  );
}
