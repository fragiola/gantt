import { describe, expect, it } from "vitest";
import { DAY, HOUR, weekdayOf } from "../../src/dates/plain-date";
import { nextOf, snapTo, startOf, UNITS } from "../../src/dates/units";
import { formatDay } from "../../src/dates/values";

const at = (y: number, m: number, d: number, h = 0, min = 0) =>
    Date.UTC(y, m - 1, d, h, min);

describe("scale units on the axis", () => {
    it("starts hours within their day, with a step", () => {
        expect(startOf(at(2026, 12, 1, 13, 40), "hour")).toBe(
            at(2026, 12, 1, 13),
        );
        expect(startOf(at(2026, 12, 1, 13, 40), "hour", 6)).toBe(
            at(2026, 12, 1, 12),
        );
        expect(nextOf(at(2026, 12, 1, 18), "hour", 6)).toBe(at(2026, 12, 2));
    });

    it("starts weeks on firstDayOfWeek 0, 1 and 6", () => {
        const thursday = at(2026, 12, 3, 10);
        expect(formatDay(startOf(thursday, "week", 1, 0))).toBe("2026-11-29");
        expect(formatDay(startOf(thursday, "week", 1, 1))).toBe("2026-11-30");
        expect(formatDay(startOf(thursday, "week", 1, 6))).toBe("2026-11-28");
        for (const first of [0, 1, 6]) {
            for (let d = 0; d < 21; d++) {
                const start = startOf(
                    at(2026, 12, 1) + d * DAY,
                    "week",
                    1,
                    first,
                );
                expect(weekdayOf(start / DAY)).toBe(first);
                expect(nextOf(start, "week") - start).toBe(7 * DAY);
            }
        }
        // two-week cells on Mondays: consecutive weeks pair up
        const a = startOf(at(2026, 12, 1), "week", 2, 1);
        expect(startOf(a + 7 * DAY, "week", 2, 1)).toBe(a);
        expect(startOf(a + 14 * DAY, "week", 2, 1)).toBe(a + 14 * DAY);
    });

    it("starts months, quarters and years in the year count, with steps", () => {
        const t = at(2026, 8, 17, 5);
        expect(formatDay(startOf(t, "month"))).toBe("2026-08-01");
        expect(formatDay(startOf(t, "month", 2))).toBe("2026-07-01");
        expect(formatDay(startOf(t, "quarter"))).toBe("2026-07-01");
        expect(formatDay(startOf(t, "quarter", 2))).toBe("2026-07-01");
        expect(formatDay(startOf(t, "year"))).toBe("2026-01-01");
        expect(formatDay(startOf(t, "year", 5))).toBe("2025-01-01");
        expect(formatDay(nextOf(at(2026, 12, 1), "month"))).toBe("2027-01-01");
        expect(formatDay(nextOf(at(2026, 11, 1), "quarter"))).toBe(
            "2027-02-01",
        );
        expect(formatDay(nextOf(at(2026, 1, 1), "year", 2))).toBe("2028-01-01");
    });

    it("gives an exclusive end and snaps to the nearer boundary", () => {
        for (const unit of UNITS) {
            const start = startOf(at(2026, 5, 14, 7), unit);
            expect(startOf(nextOf(start, unit) - 1, unit)).toBe(start);
        }
        expect(snapTo(at(2026, 12, 1, 11), "day")).toBe(at(2026, 12, 1));
        expect(snapTo(at(2026, 12, 1, 13), "day")).toBe(at(2026, 12, 2));
        expect(snapTo(at(2026, 12, 1, 13, 20), "hour")).toBe(
            at(2026, 12, 1, 13),
        );
        expect(snapTo(at(2026, 12, 1, 13, 40), "hour")).toBe(
            at(2026, 12, 1, 14),
        );
        expect(snapTo(at(2026, 12, 1, 13, 40), "hour") - at(2026, 12, 1)).toBe(
            14 * HOUR,
        );
    });
});
