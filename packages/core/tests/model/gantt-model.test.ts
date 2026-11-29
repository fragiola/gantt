import { describe, expect, it } from "vitest";
import { createGanttModel } from "../../src/model/gantt-model";
import { NOW, project } from "../fixture";

describe("the model's surface", () => {
    it("exposes exactly the verbs plus use, subscribe and dispatch, and its state", () => {
        const model = project();
        expect(Object.keys(model).sort()).toEqual(
            [
                "can",
                "check",
                "dispatch",
                "get",
                "is",
                "run",
                "state",
                "subscribe",
                "use",
            ].sort(),
        );
    });

    it("binds every verb", () => {
        const { run, can, check, get, is, use, subscribe, dispatch } =
            project();
        expect(can("task.set-progress", { taskId: "a", progress: 1 })).toBe(
            true,
        );
        expect(
            check("task.set-progress", { taskId: "a", progress: 1 }).ok,
        ).toBe(true);
        expect(run("task.set-progress", { taskId: "a", progress: 1 }).ok).toBe(
            true,
        );
        expect(get("task-by", { id: "a" })?.progress).toBe(1);
        expect(is("task-expanded", { taskId: "p" })).toBe(true);
        expect(
            dispatch({
                command: "task.set-progress",
                payload: { taskId: "a", progress: 0 },
            }).ok,
        ).toBe(true);
        expect(typeof use(() => undefined)).toBe("function");
        expect(typeof subscribe(() => undefined)).toBe("function");
    });

    it("loads in plain Node, empty without a document", () => {
        const model = createGanttModel();
        expect(model.get("rows")).toEqual([]);
        expect(model.state.tasks).toEqual([]);
    });

    it("reads today from the injected clock, in the display zone (D25)", () => {
        expect(project().get("today")).toBe("2026-12-01");
        const late = createGanttModel(
            { version: 1, tasks: [], settings: { timeZone: "Pacific/Apia" } },
            { now: () => NOW },
        );
        expect(late.get("today")).toBe("2026-12-02");
        const sp = createGanttModel(
            {
                version: 1,
                tasks: [],
                settings: { timeZone: "America/Sao_Paulo" },
            },
            { now: () => Date.UTC(2026, 11, 1, 2) },
        );
        expect(sp.get("today")).toBe("2026-11-30");
        // an empty chart's range is around today's
        expect(sp.get("range")).toEqual({
            start: "2026-10-01",
            end: "2027-01-01",
        });
    });

    it("answers its is keys", () => {
        const model = project({ readonly: true });
        expect(model.is("readonly")).toBe(true);
        expect(model.is("task-visible", { taskId: "a" })).toBe(true);
        model.run("task.set-expanded", { taskId: "p", expanded: false });
        expect(model.is("task-visible", { taskId: "a" })).toBe(false);
        expect(model.is("task-expanded", { taskId: "p" })).toBe(false);
        expect(model.is("task-expanded", { taskId: "a" })).toBe(false);
    });

    it("makes `before === after` when a command changes nothing", () => {
        const model = project();
        let same = false;
        model.subscribe((event) => {
            same = event.before === event.after;
        });
        model.run("task.set-expanded", { taskId: "p", expanded: true });
        expect(same).toBe(true);
    });
});
