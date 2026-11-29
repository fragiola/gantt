// The route of a link (D10, D13): an orthogonal path of logical points (inline along time, block
// down the rows) from the predecessor's end to the successor's end. It leaves the predecessor's
// finish going forward (its start going back), and enters the successor's start from before it
// (its finish from after it); when no single vertical fits between the two, it turns along the
// row boundary between them.
import type { LinkType } from "../document/types";

/** A point in logical coordinates: `inline` along the time axis, `block` down the rows. */
export interface LogicalPoint {
    readonly inline: number;
    readonly block: number;
}

/** A routed link path. */
export interface LinkPath {
    readonly linkId: string;
    readonly points: readonly LogicalPoint[];
}

/** A bar's geometry as a route needs it. */
export interface RouteBar {
    readonly inlineStart: number;
    readonly width: number;
    readonly row: number;
}

/** How far a route runs straight out of a bar and into one, in pixels. */
export const ROUTE_GAP = 12;

/** The points of a link of `type` from bar `a` to bar `b`, rows `rowHeight` tall. */
export function routeOf(
    type: LinkType,
    a: RouteBar,
    b: RouteBar,
    rowHeight: number,
): LogicalPoint[] {
    const fromFinish =
        type === "finish-to-start" || type === "finish-to-finish";
    const toFinish = type === "finish-to-finish" || type === "start-to-finish";
    const x1 = a.inlineStart + (fromFinish ? a.width : 0);
    const x2 = b.inlineStart + (toFinish ? b.width : 0);
    const y1 = a.row * rowHeight + rowHeight / 2;
    const y2 = b.row * rowHeight + rowHeight / 2;
    const out = fromFinish ? 1 : -1;
    const into = toFinish ? 1 : -1;
    const p = (inline: number, block: number) => ({ inline, block });
    if (out === into) {
        // finish-to-finish (start-to-start): one vertical after (before) both ends
        const x =
            out > 0
                ? Math.max(x1, x2) + ROUTE_GAP
                : Math.min(x1, x2) - ROUTE_GAP;
        return [p(x1, y1), p(x, y1), p(x, y2), p(x2, y2)];
    }
    // one vertical at x, reached going `out` from x1 and entering x2 against `into`, if it fits
    const x = x1 + out * ROUTE_GAP;
    if (out * (x2 + into * ROUTE_GAP - x) >= 0) {
        return y1 === y2
            ? [p(x1, y1), p(x2, y2)]
            : [p(x1, y1), p(x, y1), p(x, y2), p(x2, y2)];
    }
    // no single vertical fits: out of the bar, along the row boundary, into the other
    const a2 = x1 + out * ROUTE_GAP;
    const b2 = x2 + into * ROUTE_GAP;
    const boundary = (y2 > y1 ? a.row + 1 : a.row) * rowHeight;
    return [
        p(x1, y1),
        p(a2, y1),
        p(a2, boundary),
        p(b2, boundary),
        p(b2, y2),
        p(x2, y2),
    ];
}
