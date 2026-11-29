import { describe, expect, it } from "vitest";
import { keyMove } from "../../src/engine/keys";
import type { Row } from "../../src/index";

const row = (taskId: string, level: number, expandable = false): Row => ({
    taskId,
    level,
    path: "",
    posinset: 1,
    setsize: 1,
    expandable,
});
const rows = [
    row("p", 1, true),
    row("a", 2),
    row("b", 2),
    row("q", 1, true),
    row("c", 1),
];
const move = (key: string, at: number, column = 0, ctrl = false, open = true) =>
    keyMove(
        key,
        ctrl,
        { taskId: rows[at]?.taskId ?? "", column },
        rows,
        at,
        2,
        2,
        () => open,
    );

describe("the treegrid key map (D12, APG treegrid)", () => {
    it("moves between rows, by a page, and to the first and last row", () => {
        expect(move("ArrowDown", 0)).toEqual({
            focus: { taskId: "a", column: 0 },
        });
        expect(move("ArrowUp", 0)).toEqual({
            focus: { taskId: "p", column: 0 },
        });
        expect(move("ArrowDown", 4)).toEqual({
            focus: { taskId: "c", column: 0 },
        });
        expect(move("PageDown", 1, 1)).toEqual({
            focus: { taskId: "q", column: 1 },
        });
        expect(move("PageUp", 4)).toEqual({
            focus: { taskId: "b", column: 0 },
        });
        expect(move("Home", 3, 1, true)).toEqual({
            focus: { taskId: "p", column: 1 },
        });
        expect(move("End", 1, 0, true)).toEqual({
            focus: { taskId: "c", column: 0 },
        });
    });

    it("goes to the row's first and last cell, the timeline cell after the list's", () => {
        expect(move("Home", 2, 2)).toEqual({
            focus: { taskId: "b", column: 0 },
        });
        expect(move("End", 2, 0)).toEqual({
            focus: { taskId: "b", column: 2 },
        });
        expect(move("ArrowRight", 2, 1)).toEqual({
            focus: { taskId: "b", column: 2 },
        });
        expect(move("ArrowRight", 2, 2)).toEqual({
            focus: { taskId: "b", column: 2 },
        });
        expect(move("ArrowLeft", 2, 2)).toEqual({
            focus: { taskId: "b", column: 1 },
        });
    });

    it("expands a collapsed summary on Right and collapses an expanded one on Left, or goes to the parent", () => {
        expect(move("ArrowRight", 0, 0, false, false)).toEqual({
            expand: "p",
            expanded: true,
        });
        expect(move("ArrowRight", 0, 0, false, true)).toEqual({
            focus: { taskId: "p", column: 1 },
        });
        expect(move("ArrowLeft", 3, 0, false, true)).toEqual({
            expand: "q",
            expanded: false,
        });
        expect(move("ArrowLeft", 2, 0)).toEqual({
            focus: { taskId: "p", column: 0 },
        });
        expect(move("ArrowLeft", 4, 0)).toBeUndefined();
        expect(move("x", 0)).toBeUndefined();
    });
});
