import { connection } from "next/server";
import { createMember, logout, setMemberArchived, updateMember } from "@/app/actions";
import { listMembers, type Member } from "@/db/queries";
import { MemberDot } from "@/components/member-badge";
import { SubmitButton } from "@/components/submit-button";

const PALETTE = ["#2f6f4f", "#c2410c", "#2563eb", "#9333ea", "#db2777", "#ca8a04", "#0891b2"];

export default async function MembersPage() {
  await connection();
  const members = listMembers(true);
  const active = members.filter((m) => !m.archived);
  const archived = members.filter((m) => m.archived);

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
      <h1 className="text-lg font-semibold">Семья</h1>
      <p className="text-sm text-muted">
        Участники нужны, чтобы отмечать, кто выполнил дело. Входить в приложение им не нужно.
      </p>

      <ul className="space-y-2">
        {active.map((m) => (
          <li key={m.id} className="card p-3">
            <div className="flex items-center gap-2">
              <MemberDot member={m} size={32} />
              <MemberForm member={m} action={updateMember.bind(null, m.id)} submit="Сохранить" />
            </div>
            <form action={setMemberArchived.bind(null, m.id, true)} className="mt-2 text-right">
              <SubmitButton className="text-xs text-muted hover:text-danger">Убрать в архив</SubmitButton>
            </form>
          </li>
        ))}
        {active.length === 0 && <li className="card p-4 text-sm text-muted">Пока никого нет — добавьте первого участника.</li>}
      </ul>

      <section className="card p-4">
        <h2 className="mb-3 font-medium">Добавить участника</h2>
        <MemberForm action={createMember} submit="Добавить" defaultColor={PALETTE[active.length % PALETTE.length]} />
      </section>

      {archived.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-medium text-muted">Архив</h2>
          <ul className="card divide-y divide-line">
            {archived.map((m) => (
              <li key={m.id} className="flex items-center gap-3 p-3 text-muted">
                <MemberDot member={m} />
                <span className="flex-1">{m.name}</span>
                <form action={setMemberArchived.bind(null, m.id, false)}>
                  <SubmitButton className="btn-ghost text-sm">Вернуть</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form action={logout} className="pt-4 text-center">
        <SubmitButton className="text-sm text-muted underline">Выйти</SubmitButton>
      </form>
    </main>
  );
}

function MemberForm({
  member,
  action,
  submit,
  defaultColor,
}: {
  member?: Member;
  action: (fd: FormData) => Promise<void>;
  submit: string;
  defaultColor?: string;
}) {
  return (
    <form action={action} className="flex flex-1 flex-wrap gap-2">
      <input name="emoji" defaultValue={member?.emoji} placeholder="🙂" className="input w-14 text-center" maxLength={16} />
      <input name="name" defaultValue={member?.name} placeholder="Имя" required className="input min-w-0 flex-1" maxLength={40} />
      <input
        name="color"
        type="color"
        defaultValue={member?.color ?? defaultColor}
        className="h-[42px] w-12 cursor-pointer rounded-xl border border-line bg-surface p-1"
        aria-label="Цвет"
      />
      <SubmitButton className="btn-primary">{submit}</SubmitButton>
    </form>
  );
}
