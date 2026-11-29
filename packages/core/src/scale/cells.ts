// The cells of each scale row inside a window of the axis (D10). Only the cells that intersect the
// window are computed (an upper row's first one starts before it, so a partly scrolled span still
// renders), clipped to the range. A cell is kept per axis, row and start, so an unchanged cell is
// the same object from one window to the next and an adapter re-renders only the new ones.
import { type DatePart, partsOf } from "../dates/parts";
import { nextOf, type ScaleUnit, startOf } from "../dates/units";
import { freeze } from "../state/state";
import { type Axis, xOf } from "./axis";

/** A row of the time scale: a unit and a step (`{ unit: "day", step: 1 }`). */
export interface ScaleRow {
    readonly unit: ScaleUnit;
    readonly step: number;
}

/** A cell of a scale row. */
export interface ScaleCell {
    /** its start and end on the axis (wall-clock ms), clipped to the range */
    readonly start: number;
    readonly end: number;
    /** its inline offset from the axis start, and its width, in whole pixels */
    readonly inlineStart: number;
    readonly width: number;
    readonly unit: ScaleUnit;
    /** the `Intl` parts of its label (data, never text) */
    readonly parts: readonly DatePart[];
}

const kept = new WeakMap<Axis, Map<string, ScaleCell>>();

/** Counts the cells computed (the work-count tests read it). */
export const scaleWork = { cells: 0 };

/** Each row's cells intersecting `[from, to)`, top row first. */
export function scaleCells(
    rows: readonly ScaleRow[],
    axis: Axis,
    from: number,
    to: number,
    locale: string,
    firstDayOfWeek: number,
): ScaleCell[][] {
    let cache = kept.get(axis);
    if (!cache) {
        cache = new Map();
        kept.set(axis, cache);
    }
    const lo = Math.max(from, axis.start);
    const hi = Math.min(to, axis.end);
    return rows.map(({ unit, step }, row) => {
        const cells: ScaleCell[] = [];
        for (
            let start = startOf(lo, unit, step, firstDayOfWeek);
            start < hi;
            start = nextOf(start, unit, step)
        ) {
            const key = `${locale}|${row}|${unit}|${step}|${start}`;
            let cell = cache.get(key);
            if (!cell) {
                scaleWork.cells++;
                const s = Math.max(start, axis.start);
                const e = Math.min(nextOf(start, unit, step), axis.end);
                const inlineStart = xOf(axis, s);
                cell = freeze({
                    start: s,
                    end: e,
                    inlineStart,
                    width: xOf(axis, e) - inlineStart,
                    unit,
                    parts: partsOf(start, unit, locale),
                });
                if (cache.size > 8192) cache.clear();
                cache.set(key, cell);
            }
            cells.push(cell);
        }
        return cells;
    });
}
