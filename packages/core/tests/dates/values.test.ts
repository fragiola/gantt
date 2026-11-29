import { describe, expect, it, vi } from "vitest";
import { DAY, HOUR, MINUTE } from "../../src/dates/plain-date";
import { formatValue, parseValue, shiftValue } from "../../src/dates/values";
import * as zone from "../../src/dates/zone";

/** A value through the axis of `tz` and back, in its own precision. */
const roundTrip = (text: string, tz: string) =>
    formatValue(parseValue(text, tz) ?? Number.NaN, tz, text.length === 10);

describe("document values", () => {
    it("round-trips day-precision and timed values", () => {
        expect(roundTrip("2026-12-01", "UTC")).toBe("2026-12-01");
        expect(roundTrip("2026-12-01", "America/Sao_Paulo")).toBe("2026-12-01");
        expect(roundTrip("2026-12-01T09:30:00Z", "UTC")).toBe(
            "2026-12-01T09:30:00Z",
        );
        expect(
            roundTrip("2026-12-01T09:30:00-03:00", "America/Sao_Paulo"),
        ).toBe("2026-12-01T09:30:00-03:00");
        expect(roundTrip("2026-07-01T09:30:00+01:00", "Europe/London")).toBe(
            "2026-07-01T09:30:00+01:00",
        );
        // an instant written with another offset is shown in the display zone
        expect(roundTrip("2026-12-01T12:30:00Z", "America/Sao_Paulo")).toBe(
            "2026-12-01T09:30:00-03:00",
        );
        expect(roundTrip("2026-12-01T09:30Z", "UTC")).toBe(
            "2026-12-01T09:30:00Z",
        );
    });

    it("returns undefined for an invalid string, and never throws", () => {
        for (const text of [
            "2026-02-30",
            "2026-12-01T25:00:00Z",
            "2026-12-01T09:60:00Z",
            "2026-12-01T09:00:00",
            "2026-12-01 09:00Z",
            "tomorrow",
            "",
        ]) {
            expect(parseValue(text, "America/New_York"), text).toBeUndefined();
        }
    });

    it("places a day at its midnight on the axis, with no zone code (D4)", () => {
        const spy = vi.spyOn(zone, "offsetOf");
        const format = vi.spyOn(Intl, "DateTimeFormat");
        expect(parseValue("2026-12-01", "America/Sao_Paulo")).toBe(
            Date.UTC(2026, 11, 1),
        );
        expect(
            formatValue(Date.UTC(2026, 11, 2), "America/Sao_Paulo", true),
        ).toBe("2026-12-02");
        expect(shiftValue(Date.UTC(2026, 11, 2), 3 * DAY, "Pacific/Apia")).toBe(
            Date.UTC(2026, 11, 5),
        );
        expect(spy).not.toHaveBeenCalled();
        expect(format).not.toHaveBeenCalled();
        spy.mockRestore();
        format.mockRestore();
    });

    it("writes a timed value when a day-precision value leaves midnight", () => {
        expect(formatValue(Date.UTC(2026, 11, 1, 12), "UTC", true)).toBe(
            "2026-12-01T12:00:00Z",
        );
    });
});

/** Shifts a document value by a delta, and writes it back timed. */
const shift = (text: string, delta: number, tz: string) =>
    formatValue(shiftValue(parseValue(text, tz) ?? 0, delta, tz), tz, false);

describe("DST: a day move keeps the wall clock, an hour move is an instant delta", () => {
    it("UTC", () => {
        expect(shift("2026-03-08T09:00:00Z", DAY, "UTC")).toBe(
            "2026-03-09T09:00:00Z",
        );
        expect(shift("2026-03-08T09:00:00Z", HOUR, "UTC")).toBe(
            "2026-03-08T10:00:00Z",
        );
    });

    it("America/New_York: spring forward and fall back", () => {
        const tz = "America/New_York";
        expect(shift("2026-03-07T09:00:00-05:00", DAY, tz)).toBe(
            "2026-03-08T09:00:00-04:00",
        );
        expect(shift("2026-03-08T01:30:00-05:00", HOUR, tz)).toBe(
            "2026-03-08T03:30:00-04:00",
        );
        expect(shift("2026-10-31T09:00:00-04:00", DAY, tz)).toBe(
            "2026-11-01T09:00:00-05:00",
        );
        expect(shift("2026-11-01T00:30:00-04:00", 3 * HOUR, tz)).toBe(
            "2026-11-01T02:30:00-05:00",
        );
        // the axis is a wall clock: inside the repeated hour, a value folds to the earlier instant
        expect(shift("2026-11-01T01:30:00-04:00", HOUR, tz)).toBe(
            "2026-11-01T01:30:00-04:00",
        );
        // a skipped wall clock moves forward by the gap; a repeated one is the earlier instant
        expect(formatValue(Date.UTC(2026, 2, 8, 2, 30), tz, false)).toBe(
            "2026-03-08T03:30:00-04:00",
        );
        expect(formatValue(Date.UTC(2026, 10, 1, 1, 30), tz, false)).toBe(
            "2026-11-01T01:30:00-04:00",
        );
    });

    it("America/Sao_Paulo: its last DST, starting at midnight (2018)", () => {
        const tz = "America/Sao_Paulo";
        expect(shift("2018-11-03T09:00:00-03:00", DAY, tz)).toBe(
            "2018-11-04T09:00:00-02:00",
        );
        expect(formatValue(Date.UTC(2018, 10, 4, 0, 30), tz, false)).toBe(
            "2018-11-04T01:30:00-02:00",
        );
        expect(shift("2018-11-03T23:30:00-03:00", HOUR, tz)).toBe(
            "2018-11-04T01:30:00-02:00",
        );
    });

    it("Europe/London", () => {
        const tz = "Europe/London";
        expect(shift("2026-03-28T09:00:00Z", DAY, tz)).toBe(
            "2026-03-29T09:00:00+01:00",
        );
        expect(formatValue(Date.UTC(2026, 2, 29, 1, 30), tz, false)).toBe(
            "2026-03-29T02:30:00+01:00",
        );
        expect(formatValue(Date.UTC(2026, 9, 25, 1, 30), tz, false)).toBe(
            "2026-10-25T01:30:00+01:00",
        );
    });

    it("Australia/Lord_Howe: a half-hour DST", () => {
        const tz = "Australia/Lord_Howe";
        expect(shift("2026-10-03T09:00:00+10:30", DAY, tz)).toBe(
            "2026-10-04T09:00:00+11:00",
        );
        expect(formatValue(Date.UTC(2026, 9, 4, 2, 15), tz, false)).toBe(
            "2026-10-04T02:45:00+11:00",
        );
        expect(shift("2026-10-04T01:45:00+10:30", 30 * MINUTE, tz)).toBe(
            "2026-10-04T02:45:00+11:00",
        );
        expect(formatValue(Date.UTC(2026, 3, 5, 1, 45), tz, false)).toBe(
            "2026-04-05T01:45:00+11:00",
        );
    });

    it("Pacific/Apia: the skipped day (2011-12-30)", () => {
        const tz = "Pacific/Apia";
        expect(shift("2011-12-29T09:00:00-10:00", 2 * DAY, tz)).toBe(
            "2011-12-31T09:00:00+14:00",
        );
        // the wall clock of the skipped day moves forward by the 24-hour gap
        expect(shift("2011-12-29T09:00:00-10:00", DAY, tz)).toBe(
            "2011-12-31T09:00:00+14:00",
        );
        expect(shift("2011-12-29T23:00:00-10:00", HOUR, tz)).toBe(
            "2011-12-31T00:00:00+14:00",
        );
    });
});
