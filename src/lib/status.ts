export const DAY_STATUSES = {
  normal: { label: "Обычный день", emoji: "" },
  sick: { label: "Болезнь", emoji: "🤒" },
  hangover: { label: "Похмелье", emoji: "🥴" },
} as const;

export type DayStatus = keyof typeof DAY_STATUSES;

export function isDayStatus(s: string): s is DayStatus {
  return s in DAY_STATUSES;
}

/** Days with a non-normal status excuse missed chores. */
export function isExcused(status: DayStatus): boolean {
  return status !== "normal";
}
