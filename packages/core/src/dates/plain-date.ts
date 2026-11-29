// Calendar dates and the wall-clock axis (D4). Every time value inside the core is a number on the
// axis: the display zone's wall clock written as if it were UTC milliseconds, so a day is always
// 24 hours long on it, and a date or a scale cell is plain arithmetic (no zone, no `Date` object).

/** A calendar date, structurally identical to `@fragiola/primitives`' `PlainDate` (no dependency). */
export interface PlainDate {
    readonly year: number;
    /** 1–12 */
    readonly month: number;
    readonly day: number;
}

export const MINUTE = 6e4;
export const HOUR = 36e5;
export const DAY = 864e5;

/** 400 years of days: `Date.UTC` reads a year below 100 as 19xx, so years are shifted by it. */
const ERA = 146097;

/** The days since 1970-01-01 of a calendar date (any month or day overflow carries). */
export function daysOf(year: number, month: number, day: number): number {
    return Date.UTC(year + 400, month - 1, day) / DAY - ERA;
}

const floorDiv = (a: number, b: number) => Math.floor(a / b);

/** The calendar date of a day number (days since 1970-01-01), by the civil-from-days arithmetic. */
export function dateOf(days: number): PlainDate {
    const z = days + 719468;
    const era = floorDiv(z, ERA);
    const doe = z - era * ERA;
    const yoe = floorDiv(
        doe -
            floorDiv(doe, 1460) +
            floorDiv(doe, 36524) -
            floorDiv(doe, 146096),
        365,
    );
    const doy = doe - (365 * yoe + floorDiv(yoe, 4) - floorDiv(yoe, 100));
    const mp = floorDiv(5 * doy + 2, 153);
    const month = mp < 10 ? mp + 3 : mp - 9;
    return {
        year: yoe + era * 400 + (month < 3 ? 1 : 0),
        month,
        day: doy - floorDiv(153 * mp + 2, 5) + 1,
    };
}

/** The day of the week of a day number, 0 = Sunday. */
export const weekdayOf = (days: number): number => (((days + 4) % 7) + 7) % 7;

export const pad = (n: number, width = 2): string =>
    String(n).padStart(width, "0");

/** `YYYY-MM-DD` of a calendar date. */
export function formatPlainDate(date: PlainDate): string {
    return `${pad(date.year, 4)}-${pad(date.month)}-${pad(date.day)}`;
}

/** The date of `YYYY-MM-DD`, or `undefined` when it is not one (a 2026-02-30 included). */
export function parsePlainDate(text: string): PlainDate | undefined {
    const match = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text);
    if (!match) return undefined;
    const date = {
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3]),
    };
    const back = dateOf(daysOf(date.year, date.month, date.day));
    return back.month === date.month && back.day === date.day
        ? date
        : undefined;
}
