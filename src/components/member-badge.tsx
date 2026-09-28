import type { Member } from "@/db/queries";

export function MemberDot({ member, size = 20 }: { member?: Member; size?: number }) {
  const label = member ? member.emoji || member.name.slice(0, 1).toUpperCase() : "✓";
  return (
    <span
      title={member?.name}
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.55,
        background: member?.color ?? "var(--accent)",
      }}
    >
      {label}
    </span>
  );
}
