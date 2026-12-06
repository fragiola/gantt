// @fragiola/gantt/working-time: `workingTime()` (D18). `settings.workingTime` says which days and
// hours are worked (`weekdays`, `hours`, dated `exceptions`). Durations then count working
// minutes: a move keeps the working duration, a start lands on working time, a lag counts working
// minutes, and non-working scale cells get `data-non-working`. A weekday mask and an exception map
// give each day's working intervals; the cumulative working minutes per day are built lazily over
// the days asked for, so a duration is O(1) after warm-up and the cache O(days in range).
import { DAY, daysOf, MINUTE } from "../dates/plain-date";
import type { GanttSettings, WorkingTimeSettings } from "../document/types";
import {
    defineFeature,
    type GanttFeature,
    type TimeOps,
} from "../features/define-feature";

type Interval = readonly [from: number, to: number];

const DEFAULT: WorkingTimeSettings = { weekdays: [1, 2, 3, 4, 5] };
const WHOLE: readonly Interval[] = [[0, 1440]];

const minutesOf = (hhmm: string) =>
    Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const intervals = (
    hours?: readonly { readonly from: string; readonly to: string }[],
) =>
    hours
        ? hours
              .map(
                  (h): Interval => [
                      minutesOf(h.from),
                      Math.min(1440, minutesOf(h.to)),
                  ],
              )
              .filter(([from, to]) => from < to)
        : WHOLE;

const made = new WeakMap<object, TimeOps>();

/** The time ops of a working time (memoised on its settings). */
export function workingTimeOps(
    settings: WorkingTimeSettings = DEFAULT,
): TimeOps {
    const memo = made.get(settings);
    if (memo) return memo;
    const week = intervals(settings.hours);
    if (!settings.weekdays.length || !week.length) {
        // no working week (whatever its exceptions): time counts as on a calendar
        return workingTimeOps({ weekdays: [0, 1, 2, 3, 4, 5, 6] });
    }
    const mask = new Set(settings.weekdays);
    const exceptions = new Map<number, readonly Interval[]>();
    for (const e of settings.exceptions ?? []) {
        const day = daysOf(
            Number(e.date.slice(0, 4)),
            Number(e.date.slice(5, 7)),
            Number(e.date.slice(8)),
        );
        exceptions.set(
            day,
            e.working ? (e.hours ? intervals(e.hours) : week) : [],
        );
    }
    /** A day's working intervals (minutes of the day). */
    const day = (n: number): readonly Interval[] =>
        exceptions.get(n) ?? (mask.has((((n + 4) % 7) + 7) % 7) ? week : []);
    const total = (n: number) => day(n).reduce((sum, [a, b]) => sum + b - a, 0);
    // the working minutes before each day of [base, base + cum.length), from a fixed origin: a
    // wider range keeps the values it had (`offset`)
    let base = 0;
    let offset = 0;
    let cum: number[] = [];
    const before = (n: number): number => {
        if (cum.length === 0 || n < base || n >= base + cum.length) {
            const kept = cum.length ? (cum[0] as number) + offset : undefined;
            const from = Math.min(n, cum.length ? base : n) - 32;
            const to = Math.max(n, base + cum.length) + 32;
            const next = [0];
            for (let i = from; i < to; i++)
                next.push((next[next.length - 1] as number) + total(i));
            offset =
                kept === undefined ? 0 : kept - (next[base - from] as number);
            cum = next;
            base = from;
        }
        return (cum[n - base] as number) + offset;
    };
    /** The working minutes before `t` (an axis value), from the origin. */
    const at = (t: number) => {
        const n = Math.floor(t / DAY);
        const m = (t - n * DAY) / MINUTE;
        let w = before(n);
        for (const [a, b] of day(n)) w += Math.max(0, Math.min(m, b) - a);
        return w;
    };
    /**
     * The moment the working minutes reach `w`: the first one (a start: where work goes on), or
     * with `end` the last one (an end: where the work before it finishes).
     */
    const back = (w: number, end: boolean): number => {
        const fits = (n: number) => (end ? before(n) < w : before(n) <= w);
        let lo = base;
        while (!fits(lo)) lo -= 64;
        let hi = lo + 1;
        while (fits(hi)) hi += 64;
        while (hi - lo > 1) {
            const mid = Math.floor((lo + hi) / 2);
            if (fits(mid)) lo = mid;
            else hi = mid;
        }
        for (let n = lo; ; n++) {
            let left = w - before(n);
            for (const [a, b] of day(n)) {
                if (
                    left < b - a ||
                    (end && left === b - a) ||
                    (!end && left === 0)
                ) {
                    return n * DAY + (a + left) * MINUTE;
                }
                left -= b - a;
            }
        }
    };
    const ops: TimeOps = {
        startAt: (t) => back(at(t), false),
        // a span with no working time (a weekend-only task) keeps its calendar length
        moveEnd: (start, end, next) => {
            const worked = at(end) - at(start);
            return worked ? back(at(next) + worked, true) : next + end - start;
        },
        duration: (start, end) => at(end) - at(start),
        add: (t, minutes) => back(at(t) + minutes, minutes > 0),
        nonWorking: (start, end) => at(end) === at(start),
    };
    made.set(settings, ops);
    return ops;
}

/** The working time feature. */
export function workingTime(): GanttFeature<"workingTime"> {
    const opsOf = (settings: GanttSettings) =>
        workingTimeOps(settings.workingTime);
    return defineFeature({
        name: "workingTime",
        time: opsOf,
        is: {
            "time-working"(state, { at }: { readonly at: string }, q) {
                const t = q.parse(at);
                return opsOf(state.settings).duration(t, t + MINUTE) > 0;
            },
        },
        attributes: {
            cell(into, { start, end }, state) {
                if (opsOf(state.settings).nonWorking(start, end))
                    into["data-non-working"] = "";
            },
        },
    });
}
