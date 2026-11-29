import { describe, expect, it } from "vitest";
import { createGanttModel } from "../../src/model/gantt-model";
import { DEFAULT_LEVELS, zoom } from "../../src/zoom/index";
import { zoomBy } from "../../src/zoom/levels";
import { doc, task } from "../fixture";

const levels = [
    {
        scales: [
            { unit: "year", step: 1 },
            { unit: "month", step: 1 },
        ],
        cellWidth: 60,
        minCellWidth: 40,
        maxCellWidth: 100,
    },
    {
        scales: [
            { unit: "month", step: 1 },
            { unit: "day", step: 1 },
        ],
        cellWidth: 30,
        minCellWidth: 20,
        maxCellWidth: 60,
    },
] as const;

describe("zoom() (D17)", () => {
    it("keeps the zoom as model state that sets the layout's scales and cell width (D6)", () => {
        const model = createGanttModel(
            doc([task("a", "2026-12-01", "2026-12-03")]),
            { features: [zoom({ levels })] },
        );
        expect(model.get("zoom-level")).toEqual({ level: 0, cellWidth: 60 });
        expect(model.get("scales")).toEqual(levels[0].scales);
        model.run("zoom.set", { level: 1 });
        expect(model.get("scales")).toEqual(levels[1].scales);
        expect(model.get("cell-width")).toBe(30);
        expect(model.get("bar-by", { taskId: "a" })?.width).toBe(60);
        expect(model.run("zoom.set", { level: 5 })).toMatchObject({
            ok: false,
            error: { code: "invalid_payload" },
        });
    });

    it("steps the cell width as an integer and switches the level past a bound", () => {
        const model = createGanttModel(doc([]), {
            features: [zoom({ levels })],
        });
        expect(model.run("zoom.in", {})).toEqual({
            ok: true,
            value: { level: 0, cellWidth: 75 },
        });
        model.run("zoom.in", {});
        expect(model.get("zoom-level")).toEqual({ level: 0, cellWidth: 94 });
        model.run("zoom.in", {});
        expect(model.get("zoom-level")).toEqual({ level: 1, cellWidth: 20 });
        model.run("zoom.out", {});
        expect(model.get("zoom-level")).toEqual({ level: 0, cellWidth: 100 });
        for (let i = 0; i < 20; i++) model.run("zoom.out", {});
        expect(model.get("zoom-level")).toEqual({ level: 0, cellWidth: 40 });
        expect(zoomBy(levels, { level: 1, cellWidth: 20 }, 1.01)).toEqual({
            level: 1,
            cellWidth: 21,
        });
    });

    it("starts at the level that holds a cell width given at load (E24)", () => {
        const model = createGanttModel(doc([], [], { cellWidth: 25 }), {
            features: [zoom({ levels })],
        });
        expect(model.get("zoom-level")).toEqual({ level: 1, cellWidth: 25 });
        expect(
            createGanttModel(doc([]), { features: [zoom()] }).get(
                "zoom-levels",
            ),
        ).toBe(DEFAULT_LEVELS);
    });

    it("keeps a cell width given at load at the level it is told to start at, when that level holds it", () => {
        const at = (level: number, cellWidth: number) =>
            createGanttModel(doc([], [], { cellWidth }), {
                features: [zoom({ levels, level })],
            }).get("zoom-level");
        // 50 is held by both levels: the first would be chosen, the option wins and keeps it
        expect(at(1, 50)).toEqual({ level: 1, cellWidth: 50 });
        // 90 is not held by the level asked for: its own cell width
        expect(at(1, 90)).toEqual({ level: 1, cellWidth: 30 });
    });
});
