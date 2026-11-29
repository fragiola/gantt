// The document's time values (D4) to and from the wall-clock axis of the display zone: a
// day-precision `YYYY-MM-DD` is its midnight on the axis with no zone work at all; a timed RFC 3339
// value is an instant, placed on the axis by the zone's offset.
import {
    DAY,
    dateOf,
    daysOf,
    formatPlainDate,
    MINUTE,
    pad,
} from "./plain-date";
import { toInstant, toWallClock } from "./zone";

const TIMED =
    /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d)(?:\.\d+)?)?(Z|[+-]\d\d:\d\d)$/;

/** Whether a document value is day-precision (`YYYY-MM-DD`). */
export const isDay = (text: string): boolean => text.length === 10;

const parsed = new Map<string, Map<string, number | undefined>>();

/**
 * A document value on the axis of `zone`, or `undefined` when it is not a valid date or date-time.
 * Cached per value and zone: a document repeats its dates.
 */
export function parseValue(text: string, zone: string): number | undefined {
    let cache = parsed.get(zone);
    if (!cache || cache.size > 50000) {
        cache = new Map();
        parsed.set(zone, cache);
    }
    let value = cache.get(text);
    if (value === undefined && !cache.has(text)) {
        value = parse(text, zone);
        cache.set(text, value);
    }
    return value;
}

function parse(text: string, zone: string): number | undefined {
    if (isDay(text)) {
        const match = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text);
        if (!match) return undefined;
        const days = daysOf(
            Number(match[1]),
            Number(match[2]),
            Number(match[3]),
        );
        return formatPlainDate(dateOf(days)) === text ? days * DAY : undefined;
    }
    const m = TIMED.exec(text);
    if (!m) return undefined;
    const [h, min, s] = [Number(m[4]), Number(m[5]), Number(m[6] ?? 0)];
    const days = daysOf(Number(m[1]), Number(m[2]), Number(m[3]));
    if (
        formatPlainDate(dateOf(days)) !== text.slice(0, 10) ||
        h > 23 ||
        min > 59 ||
        s > 59
    ) {
        return undefined;
    }
    const zoneText = m[7] ?? "";
    const offset =
        zoneText === "Z"
            ? 0
            : (zoneText[0] === "-" ? -1 : 1) *
              (+zoneText.slice(1, 3) * 60 + +zoneText.slice(4)) *
              MINUTE;
    const instant = days * DAY + ((h * 60 + min) * 60 + s) * 1000 - offset;
    return toWallClock(instant, zone);
}

/** `YYYY-MM-DD` of the day an axis value falls in. */
export const formatDay = (t: number): string =>
    formatPlainDate(dateOf(Math.floor(t / DAY)));

/** `HH:mm` of an axis value. */
export const formatTime = (t: number): string => {
    const minutes = Math.floor((t - Math.floor(t / DAY) * DAY) / MINUTE);
    return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
};

/**
 * An axis value as a document value: `YYYY-MM-DD` when `day` and it is a midnight, else RFC 3339
 * with the zone's offset at that wall clock (`Z` in UTC).
 */
export function formatValue(t: number, zone: string, day: boolean): string {
    if (day && t % DAY === 0) return formatDay(t);
    const instant = toInstant(t, zone);
    const wall = toWallClock(instant, zone);
    const offset = Math.round((wall - instant) / MINUTE);
    const sign = offset < 0 ? "-" : "+";
    const abs = Math.abs(offset);
    const seconds = pad(Math.floor((wall % MINUTE) / 1000));
    return `${formatDay(wall)}T${formatTime(wall)}:${seconds}${
        offset === 0 && zone === "UTC"
            ? "Z"
            : `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
    }`;
}

/** Shifts an axis value: whole days keep the wall clock, any other delta is an instant delta. */
export function shiftValue(t: number, delta: number, zone: string): number {
    return delta % DAY === 0
        ? t + delta
        : toWallClock(toInstant(t, zone) + delta, zone);
}
