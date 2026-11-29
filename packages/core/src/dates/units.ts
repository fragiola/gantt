// The scale's units on the wall-clock axis (D4, D10): the start of a unit with a step, the next
// one, and snapping. Pure arithmetic on axis milliseconds: no zone code, and a day is always 24
// hours, so a day or larger unit keeps the wall clock across a DST change by construction.
import { DAY, dateOf, daysOf, HOUR, weekdayOf } from "./plain-date";

/** A unit of the time scale. */
export type ScaleUnit = "hour" | "day" | "week" | "month" | "quarter" | "year";

/** The units, smallest first. */
export const UNITS: readonly ScaleUnit[] = [
    "hour",
    "day",
    "week",
    "month",
    "quarter",
    "year",
];

/** The nominal length of each unit (a month is a twelfth of a Gregorian year): the axis scale. */
export const UNIT_MS: Readonly<Record<ScaleUnit, number>> = {
    hour: HOUR,
    day: DAY,
    week: 7 * DAY,
    month: 30.436875 * DAY,
    quarter: 91.310625 * DAY,
    year: 365.2425 * DAY,
};

const mod = (a: number, b: number) => ((a % b) + b) % b;

/** A unit in months (`month`, `quarter`, `year`), or 0. */
const monthsIn = (unit: ScaleUnit) =>
    unit === "month" ? 1 : unit === "quarter" ? 3 : unit === "year" ? 12 : 0;

/**
 * The start of the cell of `step` units holding `t`. Hours align within their day, days and weeks
 * on the epoch (a week on `firstDayOfWeek`, 0 = Sunday), months, quarters and years within the
 * year count.
 */
export function startOf(
    t: number,
    unit: ScaleUnit,
    step = 1,
    firstDayOfWeek = 1,
): number {
    const days = Math.floor(t / DAY);
    const months = monthsIn(unit) * step;
    if (months) {
        const { year, month } = dateOf(days);
        const index = year * 12 + month - 1;
        const start = index - mod(index, months);
        return daysOf(Math.floor(start / 12), mod(start, 12) + 1, 1) * DAY;
    }
    if (unit === "hour") {
        const hour = Math.floor((t - days * DAY) / HOUR);
        return days * DAY + (hour - mod(hour, step)) * HOUR;
    }
    if (unit === "day") return (days - mod(days, step)) * DAY;
    const weekStart = days - mod(weekdayOf(days) - firstDayOfWeek, 7);
    return (weekStart - mod(Math.floor(weekStart / 7), step) * 7) * DAY;
}

/** The start of the cell after the one starting at `start` (`step` units later). */
export function nextOf(start: number, unit: ScaleUnit, step = 1): number {
    const months = monthsIn(unit) * step;
    if (!months) return start + UNIT_MS[unit] * step;
    const { year, month, day } = dateOf(Math.floor(start / DAY));
    return daysOf(year, month + months, day) * DAY + (start % DAY);
}

/** `t` snapped to the nearer boundary of its `step`-unit cell. */
export function snapTo(
    t: number,
    unit: ScaleUnit,
    step = 1,
    firstDayOfWeek = 1,
): number {
    const start = startOf(t, unit, step, firstDayOfWeek);
    const end = nextOf(start, unit, step);
    return t - start < end - t ? start : end;
}
