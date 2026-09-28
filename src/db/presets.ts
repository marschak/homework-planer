import type { ScheduleType } from "@/lib/schedule";

export interface Preset {
  title: string;
  emoji: string;
  schedule_type: ScheduleType;
  /** Weekday indexes, 0 = Monday (for "weekdays" schedules) */
  days?: number[];
  interval_days?: number;
  enabled: boolean;
}

const daily = (title: string, emoji: string): Preset => ({ title, emoji, schedule_type: "daily", enabled: true });
const on = (title: string, emoji: string, days: number[], enabled = true): Preset => ({
  title,
  emoji,
  schedule_type: "weekdays",
  days,
  enabled,
});
const every = (title: string, emoji: string, interval_days: number, enabled = true): Preset => ({
  title,
  emoji,
  schedule_type: "interval",
  interval_days,
  enabled,
});

// Order here = order in the daily list (roughly by time of day).
export const PRESETS: Preset[] = [
  daily("Утренняя прогулка с собакой", "🐕"),
  daily("Завтрак", "🍳"),
  daily("Обед", "🍲"),
  daily("Ужин", "🍝"),
  daily("Мытьё посуды", "🍽️"),
  daily("Вечерняя прогулка с собакой", "🐕‍🦺"),
  every("Выкинуть мусор", "🗑️", 2),
  on("Пылесос", "🧹", [2, 5]),
  on("Влажная уборка", "🧽", [5]),
  on("Стирка", "🧺", [0, 3]),
  on("Развесить бельё", "👕", [0, 3]),
  on("Уборка ванной", "🛁", [6]),
  on("Уборка кухни", "🧼", [4]),
  every("Поход за водой", "💧", 3),
  on("Поход за продуктами", "🛒", [2, 5]),
  // Suggestions — off by default, enable on the "Задачи" page.
  { ...daily("Покормить собаку", "🦴"), enabled: false },
  on("Полить цветы", "🪴", [2, 6], false),
  on("Вытереть пыль", "🪶", [6], false),
  on("Глажка", "👔", [6], false),
  every("Сменить постельное бельё", "🛏️", 14, false),
  every("Помыть холодильник", "🧊", 30, false),
  every("Помыть окна", "🪟", 90, false),
  on("Вычесать собаку", "🪮", [6], false),
  on("Разобрать почту и счета", "📬", [6], false),
];

export function weekdayMask(days: number[] | undefined): number {
  return days?.length ? days.reduce((m, d) => m | (1 << d), 0) : 127;
}
