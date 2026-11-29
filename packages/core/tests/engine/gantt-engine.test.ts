// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { createGanttEngine } from "../../src/engine/gantt-engine";
import { createGanttModel } from "../../src/model/gantt-model";
import { work } from "../../src/state/derived";
import { dayOf, doc, link, project, summary, task } from "../fixture";
import { mount, unmountAll } from "./harness";

afterEach(unmountAll);

/** A flat chart of `n` tasks, each linked to the next. */
const flat = (n: number) =>
    doc(
        Array.from({ length: n }, (_, i) =>
            task(`t${i}`, dayOf(i % 50), dayOf((i % 50) + 2)),
        ),
        Array.from({ length: n - 1 }, (_, i) =>
            link(`l${i}`, `t${i}`, `t${i + 1}`),
        ),
        { rowHeight: 20, cellWidth: 20 },
    );

describe("the engine's surface", () => {
    it("exposes exactly the verbs, subscribe, the adapter and its model", () => {
        const engine = createGanttEngine(project());
        expect(Object.keys(engine).sort()).toEqual(
            [
                "adapter",
                "can",
                "check",
                "get",
                "is",
                "model",
                "run",
                "subscribe",
            ].sort(),
        );
        expect(Object.keys(engine.adapter).sort()).toEqual([
            "attach",
            "configure",
            "detach",
        ]);
    });

    it("runs its actions, refusing what it cannot do", () => {
        const m = mount(flat(100));
        expect(m.engine.can("scroll-to", { taskId: "t50" })).toBe(true);
        expect(m.engine.check("scroll-to", { taskId: "nope" })).toMatchObject({
            ok: false,
            error: { code: "not_found" },
        });
        expect(m.engine.check("scroll-to", { date: "soon" })).toMatchObject({
            ok: false,
            error: { path: "/date" },
        });
        m.engine.run("scroll-to", { taskId: "t50" });
        expect(m.root.scrollTop).toBe(50 * 20);
        m.engine.run("scroll-to", { date: dayOf(30) });
        expect(m.engine.get("viewport").scrollInline).toBeGreaterThan(0);
    });
});

describe("the viewport and the virtual window (D11)", () => {
    it("measures the scroller and keeps the rendered rows to the viewport plus overscan", () => {
        const m = mount(flat(1000));
        expect(m.engine.get("viewport")).toMatchObject({
            width: 800,
            height: 400,
            header: 40,
            list: 200,
        });
        // (400 - 40) / 20 = 18 rows visible, 4 more below
        expect(m.engine.get("window")).toMatchObject({
            rowStart: 0,
            rowEnd: 22,
        });
        expect(m.root.querySelectorAll('[data-gantt-part="row"]')).toHaveLength(
            22,
        );
        m.root.scrollTop = 5000;
        m.root.dispatchEvent(new Event("scroll"));
        m.flush();
        expect(m.engine.get("window")).toMatchObject({
            rowStart: 246,
            rowEnd: 272,
        });
        expect(m.root.querySelectorAll('[data-gantt-part="row"]')).toHaveLength(
            26,
        );
        expect(m.engine.get("visible-rows")[0]).toMatchObject({
            index: 246,
            row: { taskId: "t246" },
        });
    });

    it("bounds the time cells to the window, and keeps the window object while nothing moves", () => {
        const m = mount(flat(10));
        const w = m.engine.get("window");
        const [, days] = m.engine.get("visible-cells");
        // (800 - 200) / 20 = 30 days, 200 px = 10 days of overscan after
        expect(days?.length).toBe(40);
        m.root.dispatchEvent(new Event("scroll"));
        m.flush();
        expect(m.engine.get("window")).toBe(w);
    });

    it("culls the links to the window, visiting the index's candidates only", () => {
        const m = mount(flat(2000));
        m.root.scrollTop = 20 * 1000;
        m.root.dispatchEvent(new Event("scroll"));
        m.flush();
        work.links = 0;
        const links = m.engine.get("visible-links");
        expect(links).toContain("l1000");
        expect(links.length).toBeLessThanOrEqual(27);
        expect(work.links).toBeLessThanOrEqual(3 * 32);
    });

    it("keeps the scroll position through a height change and into a new model's engine", () => {
        const json = doc([
            summary("s"),
            ...Array.from({ length: 300 }, (_, i) =>
                task(`t${i}`, dayOf(0), dayOf(1), { parentId: "s" }),
            ),
        ]);
        const m = mount(json);
        m.root.scrollTop = 2000;
        m.root.dispatchEvent(new Event("scroll"));
        m.flush();
        m.model.run("task.set-expanded", { taskId: "s", expanded: false });
        m.root.scrollTop = 0; // the browser clamps it
        m.model.run("task.set-expanded", { taskId: "s", expanded: true });
        m.flush();
        expect(m.root.scrollTop).toBe(2000);
        const next = mount(json, {
            engine: {
                scroll: {
                    inline: 0,
                    block: m.engine.get("viewport").scrollBlock,
                },
            },
        });
        expect(next.root.scrollTop).toBe(2000);
    });

    it("schedules the refresh of today at the next midnight of the display zone (D25)", () => {
        const m = mount(doc([], [], { timeZone: "America/Sao_Paulo" }));
        // NOW is 2026-12-01T12:00Z, 09:00 in São Paulo: midnight is 15 hours away
        const timer = m.timers.find((one) => !one.stopped);
        expect(timer?.ms).toBe(15 * 3600_000);
        let changes = 0;
        m.engine.subscribe((event) => event.type === "change" && changes++);
        timer?.run();
        expect(changes).toBe(1);
        m.engine.adapter.detach();
        expect(m.timers.every((one) => one.stopped || one !== timer)).toBe(
            true,
        );
    });
});

describe("right to left (D13)", () => {
    it("maps client points from the inline end and mirrors the links layer", () => {
        const m = mount(flat(5), { rtl: true });
        expect(m.engine.is("rtl")).toBe(true);
        expect(m.engine.get("links-transform")).toBe("scaleX(-1)");
        const links = m.root.querySelector(
            '[data-gantt-part="links"]',
        ) as SVGElement;
        m.engine.adapter.attach(m.root);
        m.flush();
        expect(
            m.root.querySelector('[data-gantt-part="links"]'),
        ).not.toBeNull();
        void links;
        expect(
            (m.root.querySelector('[data-gantt-part="links"]') as SVGElement)
                .style.transform,
        ).toBe("scaleX(-1)");
    });
});

describe("the treegrid's focus (D12)", () => {
    it("has one tab stop, moves it with the keys and keeps a focused row rendered off screen", () => {
        const m = mount(flat(200));
        const stops = m.root.querySelectorAll('[tabindex="0"]');
        expect(stops).toHaveLength(1);
        m.engine.run("focus-task", { taskId: "t0" });
        m.flush();
        expect(document.activeElement?.getAttribute("data-gantt-part")).toBe(
            "cell",
        );
        m.key("ArrowDown");
        expect(m.engine.get("focus")).toEqual({ taskId: "t1", column: 0 });
        m.key("End");
        expect(m.engine.get("focus")).toEqual({ taskId: "t1", column: 1 });
        expect(document.activeElement?.getAttribute("data-gantt-part")).toBe(
            "timeline-cell",
        );
        // the focused row stays rendered when it scrolls out (a pinned row)
        m.root.scrollTop = 3000;
        m.root.dispatchEvent(new Event("scroll"));
        m.flush();
        expect(
            m.engine.get("visible-rows").some(({ row }) => row.taskId === "t1"),
        ).toBe(true);
        expect(
            m.engine.get("row-attributes-by", { taskId: "t1" }),
        ).toMatchObject({ "data-focused": "" });
    });

    it("takes the focus from a clicked cell", () => {
        const m = mount(flat(5));
        m.part("t3", "timeline-cell").focus();
        expect(m.engine.get("focus")).toEqual({ taskId: "t3", column: 1 });
        expect(
            m.engine.get("gridcell-attributes-by", { taskId: "t3", column: 1 }),
        ).toMatchObject({
            tabindex: "0",
            "data-focused": "",
            role: "gridcell",
            "aria-colindex": "2",
        });
        expect(m.engine.get("root-attributes")).toMatchObject({
            role: "treegrid",
            "aria-colcount": "2",
        });
        m.engine.adapter.configure({ columns: 3 });
        expect(m.engine.get("root-attributes")).toMatchObject({
            "aria-colcount": "4",
        });
    });

    it("expands, collapses and goes to the parent with Right and Left", () => {
        const m = mount(
            doc([
                summary("s", { expanded: false }),
                task("a", dayOf(0), dayOf(1), { parentId: "s" }),
            ]),
        );
        m.engine.run("focus-task", { taskId: "s" });
        m.flush();
        m.key("ArrowRight");
        expect(m.model.is("task-expanded", { taskId: "s" })).toBe(true);
        m.key("ArrowDown");
        m.key("ArrowLeft");
        expect(m.engine.get("focus")).toEqual({ taskId: "s", column: 0 });
        m.key("ArrowLeft");
        expect(m.model.is("task-expanded", { taskId: "s" })).toBe(false);
    });

    it("follows the reading order in a right-to-left page: Left expands and moves into the cells", () => {
        const m = mount(
            doc([
                summary("s", { expanded: false }),
                task("a", dayOf(0), dayOf(1), { parentId: "s" }),
            ]),
            { rtl: true, engine: { columns: 2 } },
        );
        m.engine.run("focus-task", { taskId: "s" });
        m.flush();
        m.key("ArrowLeft");
        expect(m.model.is("task-expanded", { taskId: "s" })).toBe(true);
        m.key("ArrowLeft");
        expect(m.engine.get("focus")).toEqual({ taskId: "s", column: 1 });
        m.key("ArrowRight");
        m.key("ArrowRight");
        expect(m.model.is("task-expanded", { taskId: "s" })).toBe(false);
    });

    it("emits task-click and link-click on taps", () => {
        const m = mount(flat(3));
        const events: string[] = [];
        m.engine.subscribe((event) => {
            if (event.type === "task-click")
                events.push(`task ${event.taskId}`);
            if (event.type === "link-click")
                events.push(`link ${event.linkId}`);
        });
        m.part("t1", "bar").click();
        (m.root.querySelector('[data-link-id="l0"]') as Element).dispatchEvent(
            new MouseEvent("click", { bubbles: true }),
        );
        expect(events).toEqual(["task t1", "link l0"]);
    });
});

describe("a model created elsewhere", () => {
    it("works without a root: keys answer from the model", () => {
        const engine = createGanttEngine(createGanttModel(flat(30)));
        expect(engine.get("window")).toMatchObject({ rowStart: 0 });
        expect(engine.get("visible-rows").length).toBeGreaterThan(0);
    });
});
