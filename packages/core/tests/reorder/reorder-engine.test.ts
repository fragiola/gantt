// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { reorder } from "../../src/reorder/index";
import { mount, unmountAll } from "../engine/harness";
import { doc, summary, task } from "../fixture";

afterEach(unmountAll);

const chart = () =>
    mount(
        doc([
            summary("s"),
            task("a", "2026-12-01", "2026-12-02", { parentId: "s" }),
            task("b", "2026-12-01", "2026-12-02", { parentId: "s" }),
            task("c", "2026-12-01", "2026-12-02"),
            task("d", "2026-12-01", "2026-12-02"),
        ]),
        { features: [reorder()] },
    );

describe("reorder() by pointer (D22)", () => {
    it("drags a row by its list cell: a drop indicator, then one task.reorder", () => {
        const m = chart();
        const cell = m.part("d", "cell");
        m.pointer("pointerdown", cell, 50, 40 + 4 * 36 + 18);
        m.pointer("pointermove", m.root, 50, 40 + 1 * 36 + 4);
        m.flush();
        expect(m.engine.get("drop-indicator")).toEqual({
            taskId: "d",
            targetId: "a",
            position: "before",
            row: 1,
            refused: false,
        });
        m.pointer("pointermove", m.root, 50, 40 + 0 * 36 + 18);
        m.flush();
        expect(m.engine.get("drop-indicator")).toMatchObject({
            targetId: "s",
            position: "inside",
        });
        const commands: string[] = [];
        m.model.subscribe((event) => commands.push(event.command));
        m.pointer("pointerup", m.root, 50, 40 + 0 * 36 + 18);
        expect(commands).toEqual(["task.reorder"]);
        expect(m.model.get("children-by", { taskId: "s" })).toEqual([
            "a",
            "b",
            "d",
        ]);
    });

    it("refuses a drop into the row's own branch", () => {
        const m = chart();
        m.pointer("pointerdown", m.part("s", "cell"), 50, 40 + 18);
        m.pointer("pointermove", m.root, 50, 40 + 2 * 36 + 18);
        m.flush();
        expect(m.engine.get("drop-indicator")).toMatchObject({
            targetId: "b",
            refused: true,
        });
        m.pointer("pointerup", m.root, 50, 40 + 2 * 36 + 18);
        expect(m.model.get("children-by")).toEqual(["s", "c", "d"]);
    });
});

describe("reorder() by keyboard (D22)", () => {
    it("moves with Alt+Up/Down, indents with Alt+Right and outdents with Alt+Left", () => {
        const m = chart();
        m.engine.run("focus-task", { taskId: "d" });
        m.flush();
        m.key("ArrowUp", { altKey: true });
        expect(m.model.get("children-by")).toEqual(["s", "d", "c"]);
        m.key("ArrowUp", { altKey: true });
        m.key("ArrowDown", { altKey: true });
        expect(m.model.get("children-by")).toEqual(["s", "d", "c"]);
        m.key("ArrowRight", { altKey: true });
        expect(m.model.get("children-by", { taskId: "s" })).toEqual([
            "a",
            "b",
            "d",
        ]);
        m.key("ArrowLeft", { altKey: true });
        expect(m.model.get("children-by")).toEqual(["s", "d", "c"]);
        expect(m.engine.get("focus")?.taskId).toBe("d");
    });
});
