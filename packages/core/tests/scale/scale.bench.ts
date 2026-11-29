// Bench: the cells of a 3-row scale for a window 4000 px wide (Issue #2: ≤ 0.5 ms).
import { expect, test } from "vitest";
import { DAY } from "../../src/dates/plain-date";
import { axisOf } from "../../src/scale/axis";
import { type ScaleRow, scaleCells } from "../../src/scale/cells";
import { median } from "../bench/median";

test("scale cells: 3 rows, a 4000 px window, ≤ 0.5 ms", () => {
    const rows: ScaleRow[] = [
        { unit: "month", step: 1 },
        { unit: "week", step: 1 },
        { unit: "day", step: 1 },
    ];
    const start = Date.UTC(2020, 0, 1);
    let shift = 0;
    const ms = median(
        () => {
            // a new axis each run (a zoom or a new range): nothing is reused but the parts
            const axis = axisOf(
                start,
                start + 3650 * DAY,
                rows[2] as ScaleRow,
                40 + (shift++ % 2),
            );
            const from = start + 1000 * DAY;
            return scaleCells(rows, axis, from, from + 100 * DAY, "en-US", 1);
        },
        { label: "scale cells (3 rows, 4000 px)" },
    );
    expect(ms).toBeLessThan(0.5);
});
