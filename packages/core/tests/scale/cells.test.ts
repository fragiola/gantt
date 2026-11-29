import { describe, expect, it, vi } from "vitest";
import { DAY } from "../../src/dates/plain-date";
import type { ScaleUnit } from "../../src/dates/units";
import { axisOf, tOf, xOf } from "../../src/scale/axis";
import { type ScaleRow, scaleCells, scaleWork } from "../../src/scale/cells";

const at = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d);

/** The cells of `rows` over a range, its whole width. */
function cellsOf(
    rows: ScaleRow[],
    cellWidth: number,
    start: number,
    end: number,
) {
    const axis = axisOf(
        start,
        end,
        rows[rows.length - 1] as ScaleRow,
        cellWidth,
    );
    return { axis, cells: scaleCells(rows, axis, start, end, "en-US", 1) };
}

const UNIT_STEPS: [ScaleUnit, number][] = [
    ["hour", 1],
    ["hour", 6],
    ["day", 1],
    ["day", 2],
    ["week", 1],
    ["week", 2],
    ["month", 1],
    ["month", 2],
    ["quarter", 1],
    ["year", 1],
];

describe("scale cells", () => {
    it("has integer widths that sum to the range's width, for every unit, step and zoom", () => {
        for (const [unit, step] of UNIT_STEPS) {
            for (const cellWidth of [7, 13, 40, 61, 100]) {
                const rows: ScaleRow[] = [
                    { unit: "year", step: 1 },
                    { unit, step },
                ];
                const end = unit === "hour" ? at(2026, 1, 9) : at(2029, 3, 17);
                const { axis, cells } = cellsOf(
                    rows,
                    cellWidth,
                    at(2026, 1, 1),
                    end,
                );
                for (const row of cells) {
                    let x = 0;
                    for (const cell of row) {
                        expect(Number.isInteger(cell.width)).toBe(true);
                        expect(cell.inlineStart).toBe(x);
                        x += cell.width;
                    }
                    expect(x).toBe(axis.width);
                }
            }
        }
    });

    it("sizes a day row's cells exactly at cellWidth, and an upper row as the sum of its days", () => {
        const { cells } = cellsOf(
            [
                { unit: "month", step: 1 },
                { unit: "day", step: 1 },
            ],
            30,
            at(2026, 1, 1),
            at(2026, 4, 1),
        );
        expect(cells[1]?.every((cell) => cell.width === 30)).toBe(true);
        expect(cells[0]?.map((cell) => cell.width)).toEqual([
            31 * 30,
            28 * 30,
            31 * 30,
        ]);
    });

    it("includes an upper row's cell that starts before the window, clipped to the range", () => {
        const rows: ScaleRow[] = [
            { unit: "month", step: 1 },
            { unit: "day", step: 1 },
        ];
        const axis = axisOf(
            at(2026, 1, 1),
            at(2026, 4, 1),
            rows[1] as ScaleRow,
            30,
        );
        const [months, days] = scaleCells(
            rows,
            axis,
            at(2026, 1, 20),
            at(2026, 2, 3),
            "en-US",
            1,
        );
        expect(months?.map((cell) => cell.start)).toEqual([
            at(2026, 1, 1),
            at(2026, 2, 1),
        ]);
        expect(days).toHaveLength(14);
        expect(days?.[0]?.start).toBe(at(2026, 1, 20));
        // a range that starts mid-month clips its first month
        const mid = axisOf(
            at(2026, 1, 15),
            at(2026, 3, 1),
            rows[1] as ScaleRow,
            30,
        );
        const [first] = scaleCells(rows, mid, mid.start, mid.end, "en-US", 1);
        expect(first?.[0]).toMatchObject({
            start: at(2026, 1, 15),
            inlineStart: 0,
            width: 17 * 30,
        });
    });

    it("keeps an unchanged cell the same object from one window to the next", () => {
        const rows: ScaleRow[] = [{ unit: "day", step: 1 }];
        const axis = axisOf(
            at(2026, 1, 1),
            at(2026, 3, 1),
            rows[0] as ScaleRow,
            30,
        );
        const a = scaleCells(
            rows,
            axis,
            at(2026, 1, 1),
            at(2026, 1, 10),
            "en-US",
            1,
        )[0];
        const b = scaleCells(
            rows,
            axis,
            at(2026, 1, 5),
            at(2026, 1, 12),
            "en-US",
            1,
        )[0];
        expect(b?.[0]).toBe(a?.[4]);
    });

    it("gives the labels as Intl parts, never text", () => {
        const { cells } = cellsOf(
            [
                { unit: "quarter", step: 1 },
                { unit: "month", step: 1 },
                { unit: "week", step: 1 },
            ],
            80,
            at(2026, 4, 1),
            at(2026, 7, 1),
        );
        expect(cells[0]?.[0]?.parts).toEqual([
            { type: "quarter", value: "2" },
            { type: "year", value: "2026" },
        ]);
        expect(cells[1]?.[0]?.parts.map((part) => part.type)).toEqual([
            "month",
            "literal",
            "year",
        ]);
        expect(cells[1]?.[0]?.parts[0]?.value).toBe("Apr");
    });

    it("maps time to pixels and back on the linear axis", () => {
        const axis = axisOf(
            at(2026, 1, 1),
            at(2026, 2, 1),
            { unit: "day", step: 1 },
            24,
        );
        expect(xOf(axis, at(2026, 1, 3))).toBe(48);
        expect(tOf(axis, 48)).toBe(at(2026, 1, 3));
        expect(tOf(axis, 12)).toBe(at(2026, 1, 1) + DAY / 2);
    });

    it("computes only the cells in the window plus the upper rows' first ones (work count)", () => {
        const rows: ScaleRow[] = [
            { unit: "month", step: 1 },
            { unit: "week", step: 1 },
            { unit: "day", step: 1 },
        ];
        const axis = axisOf(
            at(2020, 1, 1),
            at(2030, 1, 1),
            rows[2] as ScaleRow,
            40,
        );
        const from = at(2026, 3, 3);
        const to = from + 100 * DAY;
        scaleWork.cells = 0;
        const cells = scaleCells(rows, axis, from, to, "en-US", 1);
        expect(cells[2]).toHaveLength(100);
        const total = cells.reduce((sum, row) => sum + row.length, 0);
        expect(scaleWork.cells).toBe(total);
        // the upper rows hold the cells inside the window, plus one starting before it each
        const inside = cells
            .slice(0, 2)
            .map((row) => row.filter((cell) => cell.start >= from).length);
        expect((cells[0]?.length ?? 0) + (cells[1]?.length ?? 0)).toBe(
            (inside[0] ?? 0) + (inside[1] ?? 0) + 2,
        );
    });

    it("formats each cell's parts once per locale, unit and start", () => {
        const format = vi.spyOn(Intl.DateTimeFormat.prototype, "formatToParts");
        const rows: ScaleRow[] = [{ unit: "day", step: 1 }];
        const axis = axisOf(
            at(2027, 1, 1),
            at(2027, 2, 1),
            rows[0] as ScaleRow,
            30,
        );
        scaleCells(rows, axis, axis.start, axis.end, "pt-BR", 1);
        const again = axisOf(
            at(2027, 1, 1),
            at(2027, 2, 1),
            rows[0] as ScaleRow,
            31,
        );
        scaleCells(rows, again, again.start, again.end, "pt-BR", 1);
        expect(format).toHaveBeenCalledTimes(31);
        format.mockRestore();
    });
});
