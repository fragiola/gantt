// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { drag } from "../../src/drag/index";
import type { ResizeObserverConstructor } from "../../src/engine/host";
import type { EngineEvent, ViewChange } from "../../src/engine/types";
import { affects, createViewLog } from "../../src/engine/view-change";
import { linking } from "../../src/linking/index";
import { doc, link, summary, task } from "../fixture";
import { mount, unmountAll } from "./harness";

afterEach(unmountAll);

const chart = () => {
    let notify = () => {};
    const ResizeObserver = class {
        constructor(callback: () => void) {
            notify = callback;
        }
        observe() {}
        unobserve() {}
        disconnect() {}
    } as unknown as ResizeObserverConstructor;
    const m = mount(
        doc(
            [
                summary("p"),
                task("a", "2026-12-01", "2026-12-03", { parentId: "p" }),
                task("b", "2026-12-03", "2026-12-05", { parentId: "p" }),
                task("c", "2026-12-05", "2026-12-07"),
            ],
            [link("ab", "a", "b")],
        ),
        { features: [drag(), linking()], engine: { host: { ResizeObserver } } },
    );
    m.scroll(1100);
    const views: (ViewChange | undefined)[] = [];
    m.engine.subscribe((event: EngineEvent) => {
        if (event.type === "change") views.push(event.view);
    });
    return { m, views, notify: () => notify() };
};

describe("the engine's view changes say what they touch (Issue #28)", () => {
    it("a scroll is the window's, a resize the layout's too", () => {
        const { m, views, notify } = chart();
        m.scroll(1200, 10);
        expect(views).toEqual([{ window: true }]);
        m.setList(260);
        notify();
        expect(views[1]).toEqual({ window: true, layout: true });
    });

    it("a focus move names the tasks it leaves and takes, and the first row's", () => {
        const { m, views } = chart();
        m.engine.run("focus-task", { taskId: "b" });
        m.engine.run("focus-task", { taskId: "c" });
        expect(views[0]).toEqual({ focus: true, tasks: ["b", "p"] });
        expect(views.at(-1)).toMatchObject({
            focus: true,
            tasks: expect.arrayContaining(["b", "c"]),
        });
    });

    it("a drag frame names the dragged task and its ancestors; its drop the same", () => {
        const { m, views } = chart();
        const [x, y] = m.at("2026-12-01", 1);
        m.pointer("pointerdown", m.part("a", "bar"), x + 5, y);
        m.pointer("pointermove", m.root, x + 60, y);
        m.flush();
        m.pointer("pointermove", m.root, x + 100, y);
        m.flush();
        const frames = views.filter((v) => v?.preview);
        expect(frames.length).toBeGreaterThan(0);
        for (const v of frames)
            expect(new Set(v?.tasks)).toEqual(new Set(["a", "p"]));
        m.pointer("pointerup", m.root, x + 100, y);
        expect(new Set(views.at(-1)?.tasks)).toEqual(new Set(["a", "p"]));
    });

    it("affects: each scope by the changes that can touch it, and every part with no view", () => {
        const scroll = { window: true };
        const resize = { window: true, layout: true };
        const frame = { preview: true, tasks: ["a", "p"] };
        const focus = { focus: true, tasks: ["b"] };
        const table: [ViewChange | undefined, string, string[]?][] = [
            [undefined, "window"],
            [undefined, "model"],
            [undefined, "row", ["z"]],
            [scroll, "window"],
            [resize, "window"],
            [resize, "layout"],
            [focus, "window"],
            [focus, "row", ["b"]],
            [frame, "bar", ["a"]],
            [frame, "link", ["a", "b"]],
            [frame, "preview"],
        ];
        for (const [view, scope, tasks] of table)
            expect(affects(view, scope as "row", tasks)).toBe(true);
        const not: [ViewChange, string, string[]?][] = [
            [scroll, "layout"],
            [scroll, "row", ["a"]],
            [scroll, "bar", ["a"]],
            [scroll, "model"],
            [scroll, "preview"],
            [resize, "link", ["a", "b"]],
            [frame, "window"],
            [frame, "layout"],
            [frame, "model"],
            [frame, "bar", ["c"]],
            [frame, "row", ["a"]],
            [frame, "link", ["b", "c"]],
            [focus, "row", ["a"]],
            [focus, "bar", ["b"]],
            [focus, "link", ["b", "c"]],
            [focus, "preview"],
        ];
        for (const [view, scope, tasks] of not)
            expect(affects(view, scope as "row", tasks)).toBe(false);
    });

    it("a view log answers changedSince from the changes it keeps, and reads again past them", () => {
        const log = createViewLog();
        log.add({ window: true });
        const since = log.version();
        expect(log.changedSince(since, "model")).toBe(false);
        log.add({ preview: true, tasks: ["a"] });
        expect(log.changedSince(since, "bar", ["b"])).toBe(false);
        expect(log.changedSince(since, "bar", ["a"])).toBe(true);
        expect(log.changedSince(since, "window")).toBe(false);
        // no scope: any change
        expect(log.changedSince(since)).toBe(true);
        // a commit reaches every part
        log.add();
        expect(log.changedSince(since, "model")).toBe(true);
        // more changes than it keeps: a part that missed them reads again
        const late = log.version();
        for (let i = 0; i < 40; i++) log.add({ window: true });
        expect(log.changedSince(late, "model")).toBe(true);
        expect(log.changedSince(log.version() - 1, "model")).toBe(false);
    });
});
