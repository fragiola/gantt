// @vitest-environment jsdom
// Regressions found in review: each one a rule of AGENTS.md that a path had missed.
import { afterEach, describe, expect, it } from "vitest";
import { drag } from "../src/drag/index";
import type { GanttFeature } from "../src/features/define-feature";
import { createGanttModel, validateGantt } from "../src/model/gantt-model";
import { scheduling } from "../src/scheduling/index";
import { selection } from "../src/selection/index";
import { workingTime } from "../src/working-time/index";
import { zoom } from "../src/zoom/index";
import { mount, unmountAll } from "./engine/harness";
import { dayOf, doc, link, summary, task } from "./fixture";

afterEach(unmountAll);

describe("review regressions", () => {
    it("delivers every commit to every listener in order, a listener's command queued after", () => {
        const model = createGanttModel(doc([task("a", dayOf(0), dayOf(1))]));
        const heard: string[][] = [[], []];
        model.subscribe((event) => {
            heard[0]?.push(event.command);
            if (event.command === "task.set-progress")
                model.run("task.set-data", { taskId: "a", data: 1 });
        });
        model.subscribe((event) => heard[1]?.push(event.command));
        model.run("task.set-progress", { taskId: "a", progress: 1 });
        expect(heard).toEqual([
            ["task.set-progress", "task.set-data"],
            ["task.set-progress", "task.set-data"],
        ]);
    });

    it("places a timed bar again after a time zone change, and labels cells in a new locale", () => {
        const json = doc(
            [task("a", "2026-12-01T10:00:00Z", "2026-12-01T20:00:00Z")],
            [],
            {
                range: { start: "2026-11-01", end: "2027-01-01" },
                scales: [{ unit: "day", step: 1 }],
            },
        );
        const model = createGanttModel(json);
        model.get("bar-by", { taskId: "a" });
        model.run("settings.set", {
            settings: { timeZone: "America/New_York" },
        });
        const fresh = createGanttModel({
            ...json,
            settings: { ...json.settings, timeZone: "America/New_York" },
        });
        expect(model.get("bar-by", { taskId: "a" })).toEqual(
            fresh.get("bar-by", { taskId: "a" }),
        );
        const axis = model.get("axis");
        const before = model.get("scale-cells", {
            from: axis.start,
            to: axis.start + 864e5,
        })[0]?.[0];
        model.run("settings.set", {
            settings: { locale: "pt-BR", timeZone: null },
        });
        const after = model.get("scale-cells", {
            from: axis.start,
            to: axis.start + 864e5,
        })[0]?.[0];
        expect(after).not.toBe(before);
    });

    it("asks every task's own flag: a summary's move, an update's dates, a branch's removal", () => {
        const model = createGanttModel(
            doc([
                summary("s"),
                task("a", dayOf(0), dayOf(1), {
                    parentId: "s",
                    movable: false,
                    deletable: false,
                }),
            ]),
        );
        expect(
            model.run("task.move", { taskId: "s", delta: { days: 1 } }),
        ).toMatchObject({ ok: false, error: { reason: "movable" } });
        expect(
            model.run("task.update", {
                taskId: "a",
                fields: { start: dayOf(-1) },
            }),
        ).toMatchObject({ ok: false, error: { reason: "movable" } });
        expect(model.run("task.remove", { taskId: "s" })).toMatchObject({
            ok: false,
            error: { reason: "deletable" },
        });
    });

    it("pulls a successor back when its link is removed, in strict mode", () => {
        const model = createGanttModel(
            doc(
                [task("a", dayOf(0), dayOf(5)), task("b", dayOf(0), dayOf(1))],
                [link("ab", "a", "b")],
            ),
            {
                features: [
                    scheduling({ mode: "strict", scheduleOnLoad: true }),
                ],
            },
        );
        model.run("link.add", {
            link: {
                id: "x",
                fromTaskId: "a",
                toTaskId: "b",
                type: "start-to-start",
                lag: 0,
            },
        });
        expect(model.get("task-by", { id: "b" })?.start).toBe(dayOf(5));
        model.run("link.remove", { linkId: "ab" });
        expect(model.get("task-by", { id: "b" })?.start).toBe(dayOf(0));
    });

    it("counts empty working hours as calendar time instead of hanging", () => {
        const model = createGanttModel(
            doc([task("a", dayOf(0), dayOf(2))], [], {
                workingTime: { weekdays: [1, 2, 3, 4, 5], hours: [] },
            }),
            {
                features: [workingTime()],
            },
        );
        expect(model.get("task-duration-by", { taskId: "a" })).toBe(2 * 1440);
    });

    it("cancels a gesture on detach, and keeps the next click after a release with none", () => {
        const m = mount(doc([task("a", "2026-12-01", "2026-12-03")]), {
            features: [drag()],
        });
        m.scroll(1100);
        const [x, y] = m.at("2026-12-01", 0);
        m.pointer("pointerdown", m.part("a", "bar"), x, y);
        m.pointer("pointermove", m.root, x + 80, y);
        m.flush();
        m.pointer("pointerup", m.root, x + 80, y);
        // no click followed that release: the next press and click are the user's
        const clicks: string[] = [];
        m.engine.subscribe(
            (event) => event.type === "task-click" && clicks.push(event.taskId),
        );
        m.pointer("pointerdown", m.part("a", "bar"), x, y);
        m.part("a", "bar").click();
        expect(clicks).toEqual(["a"]);
        m.pointer("pointerdown", m.part("a", "bar"), x, y);
        m.pointer("pointermove", m.root, x + 80, y);
        m.flush();
        m.engine.adapter.detach();
        expect(m.engine.get("drag-preview")).toBeUndefined();
    });
});

describe("review regressions (0.1.0)", () => {
    const tree = () => [
        summary("s"),
        task("a", "2026-12-01", "2026-12-03", { parentId: "s" }),
        task("b", "2026-12-03", "2026-12-05", { parentId: "s" }),
        task("c", "2026-12-05", "2026-12-07"),
        task("d", "2026-12-07", "2026-12-09"),
    ];
    const click = (el: Element, init: MouseEventInit = {}) =>
        el.dispatchEvent(new MouseEvent("click", { bubbles: true, ...init }));
    const tabStops = (root: Element) =>
        [...root.querySelectorAll('[role="gridcell"][tabindex="0"]')].map(
            (cell) =>
                cell.closest("[data-task-id]")?.getAttribute("data-task-id"),
        );

    it("keeps one tab stop when the focused task is removed: the first row's", () => {
        const m = mount(doc(tree()));
        m.engine.run("focus-task", { taskId: "c" });
        m.flush();
        expect(tabStops(m.root)).toEqual(["c"]);
        m.model.run("task.remove", { taskId: "c" });
        m.flush();
        expect(m.engine.get("focus")).toBeUndefined();
        expect(tabStops(m.root)).toEqual(["s"]);
    });

    it("keeps one tab stop when a collapse hides the focused task: its nearest visible ancestor's", () => {
        const m = mount(doc(tree()));
        m.engine.run("focus-task", { taskId: "a", column: 1 });
        m.flush();
        m.model.run("task.set-expanded", { taskId: "s", expanded: false });
        m.flush();
        expect(m.engine.get("focus")).toEqual({ taskId: "s", column: 1 });
        expect(tabStops(m.root)).toEqual(["s"]);
        // the keys go on from there
        m.key("ArrowDown");
        expect(m.engine.get("focus")?.taskId).toBe("c");
    });

    it("selects the clicked row with Shift when the anchor's row is gone, and anchors on it", () => {
        for (const gone of ["removed", "hidden"]) {
            const m = mount(doc(tree()), { features: [selection()] });
            click(m.part("a", "cell"));
            if (gone === "removed") m.model.run("task.remove", { taskId: "a" });
            else
                m.model.run("task.set-expanded", {
                    taskId: "s",
                    expanded: false,
                });
            m.flush();
            click(m.part("c", "cell"), { shiftKey: true });
            expect(m.model.get("selected-task-ids")).toEqual(["c"]);
            click(m.part("d", "cell"), { shiftKey: true });
            expect(m.model.get("selected-task-ids")).toEqual(["c", "d"]);
        }
    });

    it("extends with Shift+Down from the focused row when the anchor's row is gone", () => {
        const m = mount(doc(tree()), { features: [selection()] });
        click(m.part("a", "cell"));
        m.model.run("task.remove", { taskId: "a" });
        m.engine.run("focus-task", { taskId: "c" });
        m.flush();
        m.key("ArrowDown", { shiftKey: true });
        expect(m.model.get("selected-task-ids")).toEqual(["d"]);
        m.key("ArrowUp", { shiftKey: true });
        expect(m.model.get("selected-task-ids")).toEqual(["c", "d"]);
    });

    describe("a task with no working time, moved", () => {
        const loads = (
            json: unknown,
            features: readonly GanttFeature[],
        ): unknown => validateGantt(json, { features });
        const weekend = () => task("w", "2026-12-05", "2026-12-07");

        it("keeps its calendar length through task.move", () => {
            const features = [workingTime()];
            for (const payload of [
                { taskId: "w", delta: { days: 2 } },
                { taskId: "w", start: "2026-12-07" },
            ]) {
                const model = createGanttModel(doc([weekend()]), { features });
                expect(model.run("task.move", payload).ok).toBe(true);
                expect(model.get("task-by", { id: "w" })).toMatchObject({
                    start: "2026-12-07",
                    end: "2026-12-09",
                });
                expect(loads(model.get("gantt-json"), features)).toEqual([]);
            }
        });

        it("keeps its calendar length when the scheduling pushes it", () => {
            const features = [workingTime(), scheduling()];
            const model = createGanttModel(
                doc(
                    [
                        task("a", "2026-12-01", "2026-12-03"),
                        task("w", "2026-12-05", "2026-12-06"),
                    ],
                    [link("l", "a", "w")],
                ),
                { features },
            );
            expect(
                model.run("task.move", { taskId: "a", delta: { days: 7 } }).ok,
            ).toBe(true);
            expect(model.get("task-by", { id: "w" })).toMatchObject({
                start: "2026-12-10",
                end: "2026-12-11",
            });
            expect(loads(model.get("gantt-json"), features)).toEqual([]);
        });

        it("keeps its calendar length when a drag drops it", () => {
            const features = [workingTime(), drag()];
            const m = mount(doc([weekend()]), { features });
            m.scroll(1100);
            const [x, y] = m.at("2026-12-05", 0);
            const [to] = m.at("2026-12-07", 0);
            m.pointer("pointerdown", m.part("w", "bar"), x + 2, y);
            m.pointer("pointermove", m.root, to + 2, y);
            m.flush();
            m.pointer("pointerup", m.root, to + 2, y);
            m.flush();
            expect(m.model.get("task-by", { id: "w" })).toMatchObject({
                start: "2026-12-07",
                end: "2026-12-09",
            });
            expect(loads(m.model.get("gantt-json"), features)).toEqual([]);
        });
    });

    it("refuses scroll-to with neither a task nor a date, with a result", () => {
        const m = mount(doc(tree()));
        for (const payload of [{}, undefined]) {
            expect(m.engine.can("scroll-to", payload as never)).toBe(false);
            expect(m.engine.check("scroll-to", payload as never)).toMatchObject(
                { ok: false, error: { code: "invalid_payload" } },
            );
            expect(m.engine.run("scroll-to", payload as never).ok).toBe(false);
        }
        expect(m.engine.run("scroll-to", { taskId: "d" }).ok).toBe(true);
        expect(m.engine.run("scroll-to", { date: "2026-12-05" }).ok).toBe(true);
    });

    it("gives distinct ids to the tasks and links loaded without one, whatever createId repeats", () => {
        const model = createGanttModel(
            {
                version: 1,
                tasks: [
                    { type: "task", start: "2026-12-01", end: "2026-12-02" },
                    { type: "task", start: "2026-12-02", end: "2026-12-03" },
                    task("new-1", "2026-12-03", "2026-12-04"),
                    task("x", "2026-12-04", "2026-12-05"),
                ],
                links: [
                    {
                        fromTaskId: "new-1",
                        toTaskId: "x",
                        type: "finish-to-start",
                    },
                    {
                        fromTaskId: "new-1",
                        toTaskId: "x",
                        type: "start-to-start",
                    },
                ],
            },
            { createId: () => "new" },
        );
        const { tasks, links } = model.get("gantt-json");
        expect(new Set(tasks.map((t) => t.id)).size).toBe(4);
        expect(new Set((links ?? []).map((l) => l.id)).size).toBe(2);
    });

    it("keeps the state when zoom.set or a zoom step at a bound changes nothing", () => {
        const model = createGanttModel(doc(tree()), { features: [zoom()] });
        const heard: boolean[] = [];
        model.subscribe((event) => heard.push(event.before === event.after));
        const before = model.state;
        const { level, cellWidth } = model.get("zoom-level");
        expect(model.run("zoom.set", { level, cellWidth }).ok).toBe(true);
        expect(model.state).toBe(before);
        // out to the coarsest bound, then the frames a wheel still sends there
        let steps = 0;
        for (let was: unknown; was !== model.state; steps++) {
            was = model.state;
            model.run("zoom.out", {});
        }
        expect(steps).toBeGreaterThan(1);
        const bound = model.state;
        expect(model.run("zoom.out", {}).ok).toBe(true);
        expect(model.state).toBe(bound);
        expect(bound).not.toBe(before);
        expect(heard.slice(-2)).toEqual([true, true]);
        expect(model.run("zoom.in", {}).ok).toBe(true);
        expect(model.state).not.toBe(bound);
    });

    it("keeps the state when selection.set selects what is selected, in the same order", () => {
        const model = createGanttModel(doc(tree()), {
            features: [selection()],
        });
        model.run("selection.set", { taskIds: ["a", "c"] });
        const before = model.state;
        expect(
            model.run("selection.set", { taskIds: ["a", "c", "a"] }),
        ).toEqual({ ok: true, value: { taskIds: ["a", "c"] } });
        expect(model.state).toBe(before);
        model.run("selection.set", { taskIds: ["c", "a"] });
        expect(model.state).not.toBe(before);
        expect(model.get("selected-task-ids")).toEqual(["c", "a"]);
        model.run("selection.set", { taskIds: [] });
        const empty = model.state;
        model.run("selection.set", { taskIds: [] });
        expect(model.state).toBe(empty);
    });

    it("reports a long dependency cycle once, on one of its links", () => {
        const n = 3000;
        const tasks = Array.from({ length: n }, (_, i) =>
            task(`t${i}`, "2026-12-01", "2026-12-02"),
        );
        const links = tasks.map((t, i) =>
            link(`l${i}`, t.id, `t${(i + 1) % n}`),
        );
        expect(validateGantt(doc(tasks, links))).toEqual([
            { path: "/links/1", message: "makes a dependency cycle" },
        ]);
    });
});
