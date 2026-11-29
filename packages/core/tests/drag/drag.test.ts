// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { drag } from "../../src/drag/index";
import type { EngineEvent } from "../../src/index";
import { mount, unmountAll } from "../engine/harness";
import { doc, link, milestone, summary, task } from "../fixture";

afterEach(unmountAll);

// rows of 36 px, days of 40 px; a summary over a and b, a linked to b
const chart = (readonly = false) => {
    const m = mount(
        doc(
            [
                summary("p"),
                task("a", "2026-12-01", "2026-12-03", { parentId: "p" }),
                task("b", "2026-12-03", "2026-12-05", { parentId: "p" }),
                milestone(
                    "m",
                    "2026-12-10",
                    readonly ? { movable: false } : {},
                ),
            ],
            [link("ab", "a", "b")],
        ),
        { features: [drag()] },
    );
    // 2026-12-01 is 30 days (1 200 px) into the range: in view from 1 100 px
    m.scroll(1100);
    return m;
};

describe("drag() by pointer (D14, D15)", () => {
    it("moves a bar: no command while dragging, the summary previewed, one command on drop", () => {
        const m = chart();
        const commands: string[] = [];
        m.model.subscribe((event) => commands.push(event.command));
        const bar = m.part("a", "bar");
        const [x, y] = m.at("2026-12-01", 1);
        m.pointer("pointerdown", bar, x + 5, y);
        m.pointer("pointermove", m.root, x + 7, y); // under the threshold
        m.flush();
        expect(m.engine.get("drag-preview")).toBeUndefined();
        m.pointer("pointermove", m.root, x + 5 + 80, y);
        m.flush();
        const preview = m.engine.get("drag-preview");
        expect(preview).toMatchObject({
            taskId: "a",
            mode: "move",
            start: "2026-12-03",
            end: "2026-12-05",
            refused: false,
        });
        expect(preview?.ancestors).toEqual([
            expect.objectContaining({ taskId: "p", width: 80 }),
        ]);
        expect(preview?.links.map((one) => one.linkId)).toEqual(["ab"]);
        expect(
            m.engine.get("bar-attributes-by", { taskId: "a" }),
        ).toMatchObject({ "data-dragging": "" });
        expect(commands).toEqual([]);
        // the summary is not committed mid-gesture (E11)
        expect(m.model.get("task-span-by", { taskId: "p" })?.start).toBe(
            Date.UTC(2026, 11, 1),
        );
        m.pointer("pointerup", m.root, x + 5 + 80, y);
        expect(commands).toEqual(["task.move"]);
        expect(m.model.get("task-by", { id: "a" })).toMatchObject({
            start: "2026-12-03",
            end: "2026-12-05",
        });
        expect(m.engine.get("drag-preview")).toBeUndefined();
    });

    it("resizes from the start over many cells (E27), and from the end", () => {
        const m = chart();
        m.scroll(800);
        const [x, y] = m.at("2026-12-01", 1);
        m.pointer(
            "pointerdown",
            m.part("a", "resize-handle", '[data-edge="start"]'),
            x,
            y,
        );
        m.pointer("pointermove", m.root, x - 400, y);
        m.flush();
        m.pointer("pointerup", m.root, x - 400, y);
        expect(m.model.get("task-by", { id: "a" })).toMatchObject({
            start: "2026-11-21",
            end: "2026-12-03",
        });
        // the range grew a month to the start: 2026-12-03 is now 2 520 px in
        m.scroll(2100);
        const [x2] = m.at("2026-12-03", 1);
        m.pointer(
            "pointerdown",
            m.part("a", "resize-handle", '[data-edge="end"]'),
            x2,
            y,
        );
        m.pointer("pointermove", m.root, x2 + 120, y);
        m.flush();
        m.pointer("pointerup", m.root, x2 + 120, y);
        expect(m.model.get("task-by", { id: "a" })?.end).toBe("2026-12-06");
    });

    it("sets progress from the progress handle", () => {
        const m = chart();
        const [x, y] = m.at("2026-12-01", 1);
        m.pointer("pointerdown", m.part("a", "progress-handle"), x, y);
        m.pointer("pointermove", m.root, x + 60, y);
        m.flush();
        expect(m.engine.get("drag-preview")).toMatchObject({
            mode: "progress",
            progress: 0.75,
        });
        m.pointer("pointerup", m.root, x + 60, y);
        expect(m.model.get("task-by", { id: "a" })?.progress).toBe(0.75);
    });

    it("marks a refused candidate and drops nothing", () => {
        const m = chart(true);
        const [x, y] = m.at("2026-12-10", 3);
        m.pointer("pointerdown", m.part("m", "bar"), x, y);
        m.pointer("pointermove", m.root, x + 80, y);
        m.flush();
        expect(m.engine.get("drag-preview")?.refused).toBe(true);
        expect(
            m.engine.get("bar-attributes-by", { taskId: "m" }),
        ).toMatchObject({ "data-refused": "" });
        m.pointer("pointerup", m.root, x + 80, y);
        expect(m.model.get("task-by", { id: "m" })?.start).toBe("2026-12-10");
    });

    it("cancels on Escape, pointercancel, a lost capture and a missed release (E31)", () => {
        for (const cancel of [
            "escape",
            "pointercancel",
            "lostpointercapture",
            "missed",
        ] as const) {
            const m = chart();
            const [x, y] = m.at("2026-12-01", 1);
            m.pointer("pointerdown", m.part("a", "bar"), x, y);
            m.pointer("pointermove", m.root, x + 80, y);
            m.flush();
            expect(m.engine.get("drag-preview"), cancel).toBeDefined();
            if (cancel === "escape")
                document.dispatchEvent(
                    new KeyboardEvent("keydown", { key: "Escape" }),
                );
            else if (cancel === "missed")
                m.pointer("pointermove", m.root, x + 120, y, { buttons: 0 });
            else
                m.root.dispatchEvent(
                    new PointerEvent(cancel, { pointerId: 1 }),
                );
            expect(m.engine.get("drag-preview"), cancel).toBeUndefined();
            m.pointer("pointerup", m.root, x + 80, y);
            expect(m.model.get("task-by", { id: "a" })?.start, cancel).toBe(
                "2026-12-01",
            );
            unmountAll();
        }
    });

    it("waits for a long press on touch, and a touch that moves first is the browser's scroll", () => {
        const m = chart();
        const [x, y] = m.at("2026-12-01", 1);
        m.pointer("pointerdown", m.part("a", "bar"), x, y, {
            pointerType: "touch",
        });
        m.pointer("pointermove", m.root, x + 80, y, { pointerType: "touch" });
        m.flush();
        expect(m.engine.get("drag-preview")).toBeUndefined();
        m.pointer("pointerdown", m.part("a", "bar"), x, y, {
            pointerType: "touch",
        });
        m.timers.find((t) => t.ms === 500 && !t.stopped)?.run();
        m.pointer("pointermove", m.root, x + 80, y, { pointerType: "touch" });
        m.flush();
        expect(m.engine.get("drag-preview")).toBeDefined();
        m.pointer("pointerup", m.root, x + 80, y, { pointerType: "touch" });
        expect(m.model.get("task-by", { id: "a" })?.start).toBe("2026-12-03");
    });

    it("touches only the bar, its links and its ancestors in a drag frame (work count)", () => {
        const m = chart();
        const reads: string[] = [];
        const get = m.model.get;
        (m.model as { get: typeof get }).get = ((
            key: string,
            payload?: { taskId?: string; id?: string },
        ) => {
            if (key === "bar-by" || key === "task-span-by")
                reads.push(payload?.taskId ?? payload?.id ?? "");
            return (get as (k: string, p?: unknown) => unknown)(key, payload);
        }) as typeof get;
        const [x, y] = m.at("2026-12-01", 1);
        m.pointer("pointerdown", m.part("a", "bar"), x, y);
        m.paused = true;
        reads.length = 0;
        m.pointer("pointermove", m.root, x + 80, y);
        m.flush();
        expect(new Set(reads)).toEqual(new Set(["a", "b"]));
        (m.model as { get: typeof get }).get = get;
    });
});

describe("drag() by keyboard (D15)", () => {
    it("grabs with Space, moves and resizes with the arrows, drops with Enter: one command", () => {
        const m = chart();
        const said: EngineEvent[] = [];
        m.engine.subscribe(
            (event) => event.type === "announce" && said.push(event),
        );
        m.engine.run("focus-task", { taskId: "a", column: 1 });
        m.flush();
        m.key(" ");
        expect(m.engine.get("drag-preview")).toMatchObject({ grabbed: true });
        expect(
            m.engine.get("bar-attributes-by", { taskId: "a" }),
        ).toMatchObject({ "data-grabbed": "" });
        m.key("ArrowRight");
        m.key("ArrowRight");
        expect(m.engine.get("drag-preview")).toMatchObject({
            start: "2026-12-03",
            end: "2026-12-05",
        });
        m.key("ArrowRight", { shiftKey: true });
        expect(m.engine.get("drag-preview")).toMatchObject({
            mode: "end",
            end: "2026-12-06",
        });
        m.key("ArrowLeft", { shiftKey: true, altKey: true });
        expect(m.engine.get("drag-preview")).toMatchObject({
            mode: "start",
            start: "2026-12-02",
        });
        const commands: string[] = [];
        m.model.subscribe((event) => commands.push(event.command));
        m.key("Enter");
        // moved, then resized at both ends: one batch, one step
        expect(commands).toEqual(["batch"]);
        expect(m.model.get("task-by", { id: "a" })).toMatchObject({
            start: "2026-12-02",
            end: "2026-12-06",
        });
        expect(
            said.map((event) => event.type === "announce" && event.kind),
        ).toEqual(["grab", "move", "move", "move", "move", "drop"]);
    });

    it("cancels with Escape", () => {
        const m = chart();
        m.engine.run("focus-task", { taskId: "a", column: 1 });
        m.flush();
        m.key(" ");
        m.key("ArrowRight");
        m.key("Escape");
        expect(m.engine.get("drag-preview")).toBeUndefined();
        expect(m.model.get("task-by", { id: "a" })?.start).toBe("2026-12-01");
    });
});
