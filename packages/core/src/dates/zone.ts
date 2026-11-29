// Time zones through `Intl` only (D4): a zone's offset at an instant comes from
// `Intl.DateTimeFormat#formatToParts`, cached per zone and quarter hour (every offset and every
// transition of the current zone database falls on a quarter hour), and a wall clock becomes an
// instant with the "compatible" disambiguation: a skipped time moves forward by the gap, a repeated
// time takes the earlier instant. `"UTC"` never reaches `Intl`.
import { DAY } from "./plain-date";

const QUARTER = 9e5;
const FIELDS = ["year", "month", "day", "hour", "minute", "second"];
const formats = new Map<string, Intl.DateTimeFormat>();
const offsets = new Map<string, Map<number, number>>();

function formatOf(zone: string): Intl.DateTimeFormat {
    let format = formats.get(zone);
    if (!format) {
        format = new Intl.DateTimeFormat("en-US", {
            timeZone: zone,
            hourCycle: "h23",
            year: "numeric",
            month: "numeric",
            day: "numeric",
            hour: "numeric",
            minute: "numeric",
            second: "numeric",
        });
        formats.set(zone, format);
    }
    return format;
}

/** Whether `zone` is `"UTC"` or an IANA zone this runtime knows. */
export function isTimeZone(zone: string): boolean {
    try {
        return zone === "UTC" || !!formatOf(zone);
    } catch {
        return false;
    }
}

/** The zone's offset from UTC at an instant, in milliseconds. */
export function offsetOf(zone: string, instant: number): number {
    if (zone === "UTC") return 0;
    let byQuarter = offsets.get(zone);
    if (!byQuarter) {
        byQuarter = new Map();
        offsets.set(zone, byQuarter);
    }
    const key = Math.floor(instant / QUARTER);
    let offset = byQuarter.get(key);
    if (offset === undefined) {
        const at = key * QUARTER;
        const f: number[] = [];
        for (const { type, value } of formatOf(zone).formatToParts(at)) {
            f[FIELDS.indexOf(type)] = +value;
        }
        const [year = 0, month = 1, day, hour, minute, second] = f;
        offset = Date.UTC(year, month - 1, day, hour, minute, second) - at;
        byQuarter.set(key, offset);
    }
    return offset;
}

/** The wall clock (on the axis) of an instant in `zone`. */
export const toWallClock = (instant: number, zone: string): number =>
    instant + offsetOf(zone, instant);

/** The instant of a wall clock (on the axis) in `zone`, "compatible" disambiguation. */
export function toInstant(wall: number, zone: string): number {
    if (zone === "UTC") return wall;
    const before = wall - offsetOf(zone, wall - DAY);
    const after = wall - offsetOf(zone, wall + DAY);
    const valid = (instant: number) => toWallClock(instant, zone) === wall;
    if (valid(before)) return valid(after) ? Math.min(before, after) : before;
    // a skipped wall clock (a gap): the offset before the transition moves it forward
    return valid(after) ? after : before;
}
