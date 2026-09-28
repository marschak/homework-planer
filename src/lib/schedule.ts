import { diffDays, weekdayIndex } from "./dates";

export type ScheduleType = "daily" | "weekdays" | "interval";

export interface Schedule {
  schedule_type: ScheduleType;
  /** Bitmask, bit 0 = Monday ... bit 6 = Sunday */
  weekdays: number;
  interval_days: number;
  start_date: string;
}

export function isDue(s: Schedule, date: string): boolean {
  if (date < s.start_date) return false;
  switch (s.schedule_type) {
    case "daily":
      return true;
    case "weekdays":
      return (s.weekdays & (1 << weekdayIndex(date))) !== 0;
    case "interval": {
      const n = Math.max(1, s.interval_days);
      return diffDays(date, s.start_date) % n === 0;
    }
  }
}

export function describeSchedule(s: Schedule & { times_per_day: number }): string {
  const times = s.times_per_day > 1 ? `, ${s.times_per_day} раза в день` : "";
  switch (s.schedule_type) {
    case "daily":
      return `Каждый день${times}`;
    case "weekdays": {
      const names = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].filter(
        (_, i) => s.weekdays & (1 << i),
      );
      return `${names.join(", ") || "Нет дней"}${times}`;
    }
    case "interval":
      return `Раз в ${s.interval_days} дн.${times}`;
  }
}
