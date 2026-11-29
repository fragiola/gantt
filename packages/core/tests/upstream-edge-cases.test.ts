// @vitest-environment jsdom
// The upstream edge cases of docs/survey.md (E1–E51) that no domain suite names: each one checked
// here against Fragiola's own model and engine. The others are in the suites of their domain,
// named by their id.
import { afterEach, describe, expect, it } from "vitest";
import { drag } from "../src/drag/index";
import { linking } from "../src/linking/index";
import { createGanttModel } from "../src/model/gantt-model";
import { zoom } from "../src/zoom/index";
import { mount, unmountAll } from "./engine/harness";
import { doc, link, project, summary, task } from "./fixture";

afterEach(unmountAll);

describe("upstream edge cases (docs/survey.md)", () => {
    it("E10: an update reverted by a second one gives the original JSON back", () => {
        const model = project();
        const json = model.get("gantt-json");
        model.run("task.update", {
            taskId: "a",
            fields: { progress: 0.3, kind: "x" },
        });
        model.run("task.update", {
            taskId: "a",
            fields: { progress: null, kind: null },
        });
        expect(model.get("gantt-json")).toEqual(json);
    });

    it("E12: the previewed ancestors' spans equal the roll-up after the drop", () => {
        const m = mount(
            doc([
                summary("p"),
                task("a", "2026-12-01", "2026-12-03", { parentId: "p" }),
                task("b", "2026-12-02", "2026-12-04", { parentId: "p" }),
            ]),
            { features: [drag()] },
        );
        m.scroll(1100);
        const [x, y] = m.at("2026-12-01", 1);
        m.pointer("pointerdown", m.part("a", "bar"), x, y);
        m.pointer("pointermove", m.root, x + 200, y);
        m.flush();
        const previewed = m.engine.get("drag-preview")?.ancestors[0];
        m.pointer("pointerup", m.root, x + 200, y);
        expect(m.model.get("task-span-by", { taskId: "p" })).toEqual({
            start: previewed?.start,
            end: previewed?.end,
        });
    });

    it("E18: cell widths stay integers with a settings.range that starts mid-cell", () => {
        const model = createGanttModel(
            doc([], [], {
                range: { start: "2026-11-17T07:00:00Z", end: "2027-02-03" },
                cellWidth: 33,
            }),
        );
        const axis = model.get("axis");
        for (const row of model.get("scale-cells", {
            from: axis.start,
            to: axis.end,
        })) {
            expect(
                row.every(
                    (cell) =>
                        Number.isInteger(cell.width) &&
                        Number.isInteger(cell.inlineStart),
                ),
            ).toBe(true);
            expect(row.reduce((sum, cell) => sum + cell.width, 0)).toBe(
                axis.width,
            );
        }
    });

    it("E23: a zoom level has only the scales it declares", () => {
        const levels = [
            {
                scales: [{ unit: "year", step: 1 }],
                cellWidth: 50,
                minCellWidth: 40,
                maxCellWidth: 60,
            },
            {
                scales: [
                    { unit: "month", step: 1 },
                    { unit: "day", step: 2 },
                ],
                cellWidth: 30,
                minCellWidth: 20,
                maxCellWidth: 40,
            },
        ];
        const model = createGanttModel(
            doc([], [], { scales: [{ unit: "hour", step: 1 }] }),
            { features: [zoom({ levels })] },
        );
        expect(model.get("scales")).toEqual(levels[0]?.scales);
        model.run("zoom.set", { level: 1 });
        expect(model.get("scales")).toEqual(levels[1]?.scales);
    });

    it("E25: the scale's cells are only the window's, whatever the range's length", () => {
        const m = mount(
            doc([task("a", "2020-01-01", "2030-01-01")], [], { cellWidth: 20 }),
        );
        const [months, days] = m.engine.get("visible-cells");
        expect(days?.length).toBeLessThanOrEqual(
            Math.ceil((800 - 200 + 200) / 20) + 1,
        );
        expect(months?.length).toBeLessThanOrEqual(3);
    });

    it("E26: a mouse drag starts past 4 px, not 20", () => {
        const m = mount(doc([task("a", "2026-12-01", "2026-12-03")]), {
            features: [drag()],
        });
        m.scroll(1100);
        const [x, y] = m.at("2026-12-01", 0);
        m.pointer("pointerdown", m.part("a", "bar"), x, y);
        m.pointer("pointermove", m.root, x + 3, y);
        m.flush();
        expect(m.engine.get("drag-preview")).toBeUndefined();
        m.pointer("pointermove", m.root, x + 6, y);
        m.flush();
        expect(m.engine.get("drag-preview")).toBeDefined();
    });

    it("E28: the dropped date is the pointer's time snapped, on a scale of months", () => {
        const m = mount(
            doc([task("a", "2026-03-01", "2026-04-01")], [], {
                scales: [
                    { unit: "year", step: 1 },
                    { unit: "month", step: 1 },
                ],
                cellWidth: 61,
            }),
            { features: [drag()] },
        );
        m.scroll(600);
        const [x, y] = m.at("2026-03-01", 0);
        m.pointer("pointerdown", m.part("a", "bar"), x, y);
        m.pointer("pointermove", m.root, x + 122, y);
        m.flush();
        m.pointer("pointerup", m.root, x + 122, y);
        expect(m.model.get("task-by", { id: "a" })).toMatchObject({
            start: "2026-05-01",
            end: "2026-06-01",
        });
    });

    it("E29: a progress drag runs one command, on the drop", () => {
        const m = mount(doc([task("a", "2026-12-01", "2026-12-05")]), {
            features: [drag()],
        });
        m.scroll(1100);
        const commands: string[] = [];
        m.model.subscribe((event) => commands.push(event.command));
        const [x, y] = m.at("2026-12-01", 0);
        m.pointer("pointerdown", m.part("a", "progress-handle"), x, y);
        for (let dx = 10; dx <= 80; dx += 10) {
            m.pointer("pointermove", m.root, x + dx, y);
            m.flush();
        }
        expect(commands).toEqual([]);
        m.pointer("pointerup", m.root, x + 80, y);
        expect(commands).toEqual(["task.set-progress"]);
    });

    it("E32: a link's path follows its bars through a zoom, in logical points (RTL mirrors the layer only)", () => {
        const model = createGanttModel(
            doc(
                [
                    task("a", "2026-12-01", "2026-12-03"),
                    task("b", "2026-12-05", "2026-12-06"),
                ],
                [link("ab", "a", "b")],
            ),
            { features: [zoom()] },
        );
        const before = model.get("link-path-by", { linkId: "ab" });
        model.run("zoom.in", {});
        const after = model.get("link-path-by", { linkId: "ab" });
        expect(after).not.toBe(before);
        const a = model.get("bar-by", { taskId: "a" });
        expect(after?.points[0]?.inline).toBe(
            (a?.inlineStart ?? 0) + (a?.width ?? 0),
        );
        const rtl = mount(
            doc(
                [
                    task("a", "2026-12-01", "2026-12-03"),
                    task("b", "2026-12-05", "2026-12-06"),
                ],
                [link("ab", "a", "b")],
            ),
            { rtl: true },
        );
        expect(rtl.engine.get("links-transform")).toBe("scaleX(-1)");
    });

    it("E34: keys are the root's only: another chart and the app's own fields ignore them", () => {
        const one = mount(
            doc([
                task("a", "2026-12-01", "2026-12-02"),
                task("b", "2026-12-01", "2026-12-02"),
            ]),
            { features: [linking()] },
        );
        const two = mount(
            doc([
                task("a", "2026-12-01", "2026-12-02"),
                task("b", "2026-12-01", "2026-12-02"),
            ]),
        );
        one.engine.run("focus-task", { taskId: "a" });
        two.engine.run("focus-task", { taskId: "a" });
        one.flush();
        two.flush();
        one.key("ArrowDown", {}, one.part("a", "cell"));
        expect(one.engine.get("focus")?.taskId).toBe("b");
        expect(two.engine.get("focus")?.taskId).toBe("a");
        const field = document.createElement("input");
        one.part("b", "cell").append(field);
        one.key("ArrowUp", {}, field);
        expect(one.engine.get("focus")?.taskId).toBe("b");
    });

    it("E35: the focus survives a data update and its row leaving the window", () => {
        const m = mount(
            doc(
                Array.from({ length: 200 }, (_, i) =>
                    task(`t${i}`, "2026-12-01", "2026-12-02"),
                ),
            ),
        );
        m.engine.run("focus-task", { taskId: "t2" });
        m.flush();
        m.model.run("task.set-progress", { taskId: "t2", progress: 0.5 });
        m.scroll(0, 4000);
        expect(m.engine.get("focus")?.taskId).toBe("t2");
        expect(
            m.engine.get("visible-rows").some(({ row }) => row.taskId === "t2"),
        ).toBe(true);
    });

    it("E36: the scroll position survives a height change", () => {
        const m = mount(
            doc([
                summary("s"),
                ...Array.from({ length: 300 }, (_, i) =>
                    task(`t${i}`, "2026-12-01", "2026-12-02", {
                        parentId: "s",
                    }),
                ),
            ]),
        );
        m.scroll(0, 3000);
        m.model.run("task.set-expanded", { taskId: "s", expanded: false });
        m.root.scrollTop = 0;
        m.model.run("task.set-expanded", { taskId: "s", expanded: true });
        m.flush();
        expect(m.root.scrollTop).toBe(3000);
    });

    it("E37: each task is one row element holding its list cells and its timeline cell", () => {
        const m = mount(
            doc([
                summary("s"),
                task("a", "2026-12-01", "2026-12-02", { parentId: "s" }),
                task("b", "2026-12-01", "2026-12-02"),
            ]),
        );
        for (const row of m.root.querySelectorAll('[data-gantt-part="row"]')) {
            expect(row.querySelectorAll('[role="gridcell"]')).toHaveLength(2);
            expect(
                row.querySelector('[data-gantt-part="timeline-cell"]'),
            ).not.toBeNull();
        }
        expect(
            m.engine.get("row-attributes-by", { taskId: "a" }),
        ).toMatchObject({ "aria-level": "2" });
    });

    it("E43: a dependency cycle cannot exist, so every scheduling pass ends", () => {
        const model = createGanttModel(
            doc(
                [
                    task("a", "2026-12-01", "2026-12-02"),
                    task("b", "2026-12-02", "2026-12-03"),
                ],
                [link("ab", "a", "b")],
            ),
        );
        expect(
            model.run("link.add", {
                link: {
                    fromTaskId: "b",
                    toTaskId: "a",
                    type: "start-to-start",
                },
            }),
        ).toMatchObject({
            ok: false,
            error: { reason: "cycle" },
        });
    });

    it("E51: ends are exclusive: a one-day task is one day cell wide", () => {
        const model = createGanttModel(
            doc([task("a", "2026-12-01", "2026-12-02")]),
        );
        expect(model.get("bar-by", { taskId: "a" })?.width).toBe(
            model.get("cell-width"),
        );
    });
});
