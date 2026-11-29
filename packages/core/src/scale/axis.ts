// The linear time axis (D10): `x(t) = (t - start) * pxPerMs`, with `pxPerMs` from the lowest
// scale row's cell width per unit. Edges are rounded to whole pixels, so every cell width is an
// integer and the widths of a row sum to its span, whatever the unit (months included).
import { UNIT_MS } from "../dates/units";
import type { ScaleRow } from "./cells";

/** The axis of a range: its start and end (axis ms), its scale and its width in pixels. */
export interface Axis {
    readonly start: number;
    readonly end: number;
    readonly pxPerMs: number;
    readonly width: number;
}

/** The axis of `[start, end)` for the lowest scale row and its cell width. */
export function axisOf(
    start: number,
    end: number,
    lowest: ScaleRow,
    cellWidth: number,
): Axis {
    const pxPerMs = cellWidth / (UNIT_MS[lowest.unit] * lowest.step);
    return {
        start,
        end,
        pxPerMs,
        width: Math.round((end - start) * pxPerMs),
    };
}

/** The pixel (from the axis start, inline) of a time: a whole pixel. */
export const xOf = (axis: Axis, t: number): number =>
    Math.round((t - axis.start) * axis.pxPerMs);

/** The time at a pixel (from the axis start, inline). */
export const tOf = (axis: Axis, x: number): number =>
    axis.start + x / axis.pxPerMs;
