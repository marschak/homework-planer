import { describe, expect, it } from "vitest";
import { isDue, type Schedule } from "./schedule";
import { addDays, dateRange, endOfMonth, isValidDate, startOfWeek, weekdayIndex } from "./dates";

const base: Schedule = { schedule_type: "daily", weekdays: 127, interval_days: 1, start_date: "2026-09-01" };

describe("dates", () => {
  it("handles month and year boundaries", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-29", 1)).toBe("2026-03-30"); // DST in Europe
    expect(endOfMonth("2028-02-10")).toBe("2028-02-29");
    expect(dateRange("2026-09-28", "2026-10-04")).toHaveLength(7);
  });
  it("uses Monday as first weekday", () => {
    expect(weekdayIndex("2026-09-28")).toBe(0); // Monday
    expect(weekdayIndex("2026-10-04")).toBe(6); // Sunday
    expect(startOfWeek("2026-10-04")).toBe("2026-09-28");
  });
  it("validates dates", () => {
    expect(isValidDate("2026-02-30")).toBe(false);
    expect(isValidDate("2026-9-1")).toBe(false);
    expect(isValidDate("2026-09-01")).toBe(true);
  });
});

describe("isDue", () => {
  it("daily is due every day from start", () => {
    expect(isDue(base, "2026-08-31")).toBe(false);
    expect(isDue(base, "2026-09-01")).toBe(true);
    expect(isDue(base, "2027-03-15")).toBe(true);
  });
  it("weekdays uses bitmask Mon..Sun", () => {
    const sat = { ...base, schedule_type: "weekdays" as const, weekdays: 1 << 5 };
    expect(isDue(sat, "2026-10-03")).toBe(true); // Saturday
    expect(isDue(sat, "2026-10-04")).toBe(false);
  });
  it("interval counts from start date", () => {
    const every3 = { ...base, schedule_type: "interval" as const, interval_days: 3 };
    expect(isDue(every3, "2026-09-01")).toBe(true);
    expect(isDue(every3, "2026-09-02")).toBe(false);
    expect(isDue(every3, "2026-09-04")).toBe(true);
    expect(isDue(every3, "2026-10-01")).toBe(true); // 30 days later
  });
});
