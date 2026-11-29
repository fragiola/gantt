import { describe, expect, it } from "vitest";
import { criticalPath, criticalWork } from "../../src/critical-path/index";
import { createGanttModel } from "../../src/model/gantt-model";
import { scheduling } from "../../src/scheduling/index";
import { dayOf, doc, link, milestone, summary, task } from "../fixture";

// a → b → d is the longest chain; c runs beside b with two days of slack
const network = () =>
    createGanttModel(
        doc(
            [
                summary("s"),
                task("a", dayOf(0), dayOf(2), { parentId: "s" }),
                task("b", dayOf(2), dayOf(6), { parentId: "s" }),
                task("c", dayOf(2), dayOf(4), { parentId: "s" }),
                task("d", dayOf(6), dayOf(7)),
                milestone("e", dayOf(7)),
            ],
            [
                link("ab", "a", "b"),
                link("ac", "a", "c"),
                link("bd", "b", "d"),
                link("cd", "c", "d"),
                link("de", "d", "e"),
            ],
        ),
        { features: [scheduling(), criticalPath()] },
    );

describe("criticalPath() (D20)", () => {
    it("requires scheduling(), failing at creation with both named", () => {
        expect(() =>
            createGanttModel(doc([]), { features: [criticalPath()] }),
        ).toThrow(
            'feature "criticalPath" requires feature "scheduling": install it too',
        );
    });

    it("finds the critical tasks and links, and each task's slack", () => {
        const model = network();
        expect(model.get("critical-tasks")).toEqual(
            expect.arrayContaining(["a", "b", "d", "e"]),
        );
        expect(model.get("critical-tasks")).toHaveLength(4);
        expect(model.get("task-slack-by", { taskId: "c" })).toBe(2 * 1440);
        expect(model.get("task-slack-by", { taskId: "b" })).toBe(0);
        expect(model.is("task-critical", { taskId: "c" })).toBe(false);
        expect(model.is("link-critical", { linkId: "bd" })).toBe(true);
        expect(model.is("link-critical", { linkId: "cd" })).toBe(false);
        expect(model.get("bar-attributes-by", { taskId: "b" })).toMatchObject({
            "data-critical": "",
        });
        expect(model.get("link-attributes-by", { linkId: "bd" })).toMatchObject(
            { "data-critical": "" },
        );
        expect(model.get("task-slack-by", { taskId: "s" })).toBeUndefined();
    });

    it("follows the schedule: a longer side task becomes critical", () => {
        const model = network();
        model.run("task.resize", { taskId: "c", edge: "end", to: dayOf(8) });
        expect(model.is("task-critical", { taskId: "c" })).toBe(true);
        expect(model.is("task-critical", { taskId: "b" })).toBe(false);
    });

    it("is memoised on the state: a second read visits nothing", () => {
        const model = network();
        criticalWork.visits = 0;
        model.get("critical-tasks");
        expect(criticalWork.visits).toBe(5);
        criticalWork.visits = 0;
        model.get("critical-tasks");
        model.is("task-critical", { taskId: "a" });
        expect(criticalWork.visits).toBe(0);
    });

    it("skips summaries and undated tasks with no error (E50)", () => {
        const model = createGanttModel(
            doc([summary("s"), milestone("m", dayOf(0))]),
            {
                features: [scheduling(), criticalPath()],
            },
        );
        expect(model.get("critical-tasks")).toEqual(["m"]);
    });
});
