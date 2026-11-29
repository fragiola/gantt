// The labels of scale cells as data (D4): `Intl.DateTimeFormat` parts of the cell's start, never
// text. The axis is a wall clock written as UTC, so every formatter runs in UTC and no zone is
// involved. Formatters are cached per locale and unit, and parts per locale, unit and start, so a
// scroll frame formats only the cells it has never shown.

import { freeze } from "../state/state";
import { dateOf } from "./plain-date";
import type { ScaleUnit } from "./units";

/** One part of a cell's label: an `Intl` part (`month`, `day`, `literal`, …) or `quarter`. */
export interface DatePart {
    readonly type: string;
    readonly value: string;
}

const OPTIONS: Readonly<Record<ScaleUnit, Intl.DateTimeFormatOptions>> = {
    hour: { hour: "2-digit", minute: "2-digit" },
    day: { day: "numeric" },
    week: { day: "numeric", month: "short" },
    month: { month: "short", year: "numeric" },
    quarter: { year: "numeric" },
    year: { year: "numeric" },
};

const formats = new Map<string, Intl.DateTimeFormat>();
const cache = new Map<string, readonly DatePart[]>();

/** The label parts of a cell of `unit` starting at `start` (on the axis), in `locale`. */
export function partsOf(
    start: number,
    unit: ScaleUnit,
    locale: string,
): readonly DatePart[] {
    const key = `${locale}|${unit}|${start}`;
    let parts = cache.get(key);
    if (!parts) {
        const formatKey = `${locale}|${unit}`;
        let format = formats.get(formatKey);
        if (!format) {
            format = new Intl.DateTimeFormat(locale, {
                ...OPTIONS[unit],
                timeZone: "UTC",
            });
            formats.set(formatKey, format);
        }
        const formatted = format
            .formatToParts(start)
            .map(({ type, value }) => freeze({ type, value }));
        parts = freeze(
            unit === "quarter"
                ? [
                      {
                          type: "quarter",
                          value: String(
                              Math.ceil(
                                  dateOf(Math.floor(start / 864e5)).month / 3,
                              ),
                          ),
                      },
                      ...formatted,
                  ]
                : formatted,
        );
        if (cache.size > 4096) cache.clear();
        cache.set(key, parts);
    }
    return parts;
}
