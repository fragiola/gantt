import { describe, expect, it } from "vitest";
import { createGanttModel } from "../../src/model/gantt-model";
import { selection } from "../../src/selection/index";
import { doc, milestone, project, summary, task } from "../fixture";

const tasks = [
    summary("p"),
    task("a", "2026-12-01", "2026-12-03", { parentId: "p" }),
    task("b", "2026-12-03", "2026-12-05", { parentId: "p" }),
    milestone("m", "2026-12-10"),
];

describe("selection()", () => {
    it("sets, reads and asks the selection through the verbs", () => {
        const model = createGanttModel(doc(tasks), { features: [selection()] });
        expect(model.get("selected-task-ids")).toEqual([]);
        expect(
            model.run("selection.set", { taskIds: ["a", "m", "a"] }),
        ).toEqual({
            ok: true,
            value: { taskIds: ["a", "m"] },
        });
        expect(model.is("task-selected", { taskId: "m" })).toBe(true);
        expect(model.is("task-selected", { taskId: "b" })).toBe(false);
        expect(model.can("selection.set", { taskIds: ["zz"] })).toBe(false);
        expect(
            model.check("selection.set", { taskIds: ["a", "zz"] }),
        ).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/taskIds/1" },
        });
    });

    it("selects one task at most in single mode", () => {
        const model = createGanttModel(doc(tasks), {
            features: [selection({ mode: "single" })],
        });
        expect(
            model.run("selection.set", { taskIds: ["a", "b"] }),
        ).toMatchObject({
            ok: false,
            error: { code: "invalid_payload" },
        });
        expect(model.get("root-attributes")).not.toHaveProperty(
            "aria-multiselectable",
        );
    });

    it("drops a removed task from the selection, in the same step", () => {
        const model = createGanttModel(doc(tasks), { features: [selection()] });
        model.run("selection.set", { taskIds: ["a", "m"] });
        let events = 0;
        model.subscribe(() => events++);
        model.run("task.remove", { taskId: "p" });
        expect(model.get("selected-task-ids")).toEqual(["m"]);
        expect(events).toBe(1);
    });

    it("marks selected rows and bars, and the root as multiselectable", () => {
        const model = createGanttModel(doc(tasks), { features: [selection()] });
        model.run("selection.set", { taskIds: ["a"] });
        expect(model.get("row-attributes-by", { taskId: "a" })).toMatchObject({
            "data-selected": "",
            "aria-selected": "true",
        });
        expect(model.get("row-attributes-by", { taskId: "b" })).toMatchObject({
            "aria-selected": "false",
        });
        expect(model.get("bar-attributes-by", { taskId: "a" })).toMatchObject({
            "data-selected": "",
        });
        expect(model.get("root-attributes")).toMatchObject({
            "aria-multiselectable": "true",
        });
        expect(selection().rootProps?.selected).toEqual({
            get: "selected-task-ids",
            command: "selection.set",
            field: "taskIds",
        });
    });

    it("is not_found without the feature, naming it", () => {
        expect(
            project().run("selection.set" as never, { taskIds: [] } as never),
        ).toMatchObject({
            ok: false,
            error: {
                code: "not_found",
                message: '"selection.set" requires selection()',
            },
        });
    });
});
