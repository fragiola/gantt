import { describe, expect, it } from "vitest";
import {
    DAY,
    dateOf,
    daysOf,
    formatPlainDate,
    parsePlainDate,
    weekdayOf,
} from "../../src/dates/plain-date";

describe("plain dates", () => {
    it("maps calendar dates to day numbers and back, over four centuries", () => {
        for (let days = -150000; days < 150000; days += 97) {
            const date = dateOf(days);
            expect(daysOf(date.year, date.month, date.day)).toBe(days);
        }
        expect(daysOf(1970, 1, 1)).toBe(0);
        expect(dateOf(daysOf(2024, 2, 29))).toEqual({
            year: 2024,
            month: 2,
            day: 29,
        });
        expect(daysOf(50, 1, 1) * DAY).toBe(
            Date.UTC(2050, 0, 1) - 2000 * 365.2425 * DAY,
        );
    });

    it("knows the weekday, 0 = Sunday", () => {
        expect(weekdayOf(daysOf(1970, 1, 1))).toBe(4);
        expect(weekdayOf(daysOf(2026, 11, 29))).toBe(0);
        expect(weekdayOf(daysOf(1969, 12, 31))).toBe(3);
    });

    it("parses and formats YYYY-MM-DD, refusing a day that does not exist", () => {
        expect(parsePlainDate("2026-12-01")).toEqual({
            year: 2026,
            month: 12,
            day: 1,
        });
        expect(formatPlainDate({ year: 26, month: 1, day: 5 })).toBe(
            "0026-01-05",
        );
        for (const text of ["2026-02-30", "2026-13-01", "2026-1-01", "x", ""]) {
            expect(parsePlainDate(text), text).toBeUndefined();
        }
    });
});
