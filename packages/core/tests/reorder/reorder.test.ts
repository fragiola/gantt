import { describe, expect, it } from "vitest";
import { createGanttModel } from "../../src/model/gantt-model";
import { reorder } from "../../src/reorder/index";
import { dayOf, doc, link, summary, task } from "../fixture";

const tree = () =>
    createGanttModel(
        doc(
            [
                summary("p1"),
                task("a", dayOf(0), dayOf(2), { parentId: "p1" }),
                summary("p2", { parentId: "p1" }),
                summary("p3", { parentId: "p2" }),
                summary("p4", { parentId: "p3" }),
                task("d", dayOf(1), dayOf(9), { parentId: "p4" }),
                summary("q"),
                task("e", dayOf(3), dayOf(4), { parentId: "q" }),
                task("10", dayOf(0), dayOf(1)),
                task("2", dayOf(0), dayOf(1)),
                task("1", dayOf(0), dayOf(1)),
            ],
            [link("de", "d", "e")],
        ),
        { features: [reorder()] },
    );
const order = (model: ReturnType<typeof tree>, parent?: string) =>
    model.get("children-by", parent === undefined ? {} : { taskId: parent });

describe("reorder()", () => {
    it("reorders a parent with its whole branch (E38)", () => {
        const model = tree();
        expect(
            model.run("task.reorder", { taskId: "p1", to: { index: 2 } }).ok,
        ).toBe(true);
        expect(order(model)).toEqual(["q", "10", "p1", "2", "1"]);
        expect(
            model
                .get("rows")
                .map((row) => row.taskId)
                .slice(2, 9),
        ).toEqual(["10", "p1", "a", "p2", "p3", "p4", "d"]);
    });

    it("inserts at the exact index, the last one included (E40)", () => {
        const model = tree();
        model.run("task.reorder", {
            taskId: "e",
            to: { parentId: "p1", index: 1 },
        });
        expect(order(model, "p1")).toEqual(["a", "e", "p2"]);
        model.run("task.reorder", {
            taskId: "a",
            to: { parentId: "p1", index: 2 },
        });
        expect(order(model, "p1")).toEqual(["e", "p2", "a"]);
        model.run("task.reorder", {
            taskId: "a",
            to: { parentId: "q", index: 0 },
        });
        expect(order(model, "q")).toEqual(["a"]);
    });

    it("keeps numeric-looking ids in the order asked (E1, E2)", () => {
        const model = tree();
        model.run("task.reorder", { taskId: "1", to: { index: 2 } });
        model.run("task.reorder", { taskId: "10", to: { index: 4 } });
        expect(order(model)).toEqual(["p1", "q", "1", "2", "10"]);
    });

    it("outdents at depths 3 and 4, after its parent (E39)", () => {
        const model = tree();
        expect(model.run("task.outdent", { taskId: "d" }).ok).toBe(true);
        expect(order(model, "p3")).toEqual(["p4", "d"]);
        expect(model.run("task.outdent", { taskId: "d" }).ok).toBe(true);
        expect(order(model, "p2")).toEqual(["p3", "d"]);
        model.run("task.outdent", { taskId: "d" });
        model.run("task.outdent", { taskId: "d" });
        expect(order(model)).toEqual(["p1", "d", "q", "10", "2", "1"]);
        expect(model.run("task.outdent", { taskId: "d" })).toMatchObject({
            ok: false,
            error: { reason: "root" },
        });
    });

    it("indents under the summary just before, refusing a task before it", () => {
        const model = tree();
        expect(model.run("task.indent", { taskId: "10" }).ok).toBe(true);
        expect(order(model, "q")).toEqual(["e", "10"]);
        expect(model.run("task.indent", { taskId: "1" })).toMatchObject({
            ok: false,
            error: { reason: "no-summary" },
        });
    });

    it("refuses a move into its own descendants, and a parent that is not a summary", () => {
        const model = tree();
        expect(
            model.run("task.reorder", {
                taskId: "p2",
                to: { parentId: "p4", index: 0 },
            }),
        ).toMatchObject({
            ok: false,
            error: { reason: "descendant" },
        });
        expect(
            model.run("task.reorder", {
                taskId: "p2",
                to: { parentId: "p2", index: 0 },
            }),
        ).toMatchObject({
            ok: false,
            error: { reason: "descendant" },
        });
        expect(
            model.run("task.reorder", {
                taskId: "e",
                to: { parentId: "a", index: 0 },
            }),
        ).toMatchObject({
            ok: false,
            error: { reason: "not-summary" },
        });
    });

    it("updates both parents' roll-up, the links' rows, and moves back to the same JSON (E41)", () => {
        const model = tree();
        const json = model.get("gantt-json");
        model.run("task.reorder", {
            taskId: "e",
            to: { parentId: "p1", index: 0 },
        });
        expect(model.get("task-span-by", { taskId: "q" })).toBeUndefined();
        expect(model.get("task-span-by", { taskId: "p1" })?.end).toBe(
            Date.UTC(2026, 0, 10),
        );
        expect(model.get("link-path-by", { linkId: "de" })).toBeDefined();
        model.run("task.reorder", {
            taskId: "e",
            to: { parentId: "q", index: 0 },
        });
        expect(model.get("gantt-json")).toEqual(json);
    });
});
