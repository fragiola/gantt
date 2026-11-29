import { describe, expect, it } from "vitest";
import { baselines } from "../../src/baselines/index";
import { createGanttModel } from "../../src/model/gantt-model";
import { doc, milestone, summary, task } from "../fixture";

const model = () =>
    createGanttModel(
        doc([
            summary("p"),
            task("a", "2026-12-01", "2026-12-03", { parentId: "p" }),
            milestone("m", "2026-12-10", {
                baseline: { start: "2026-12-08", end: "2026-12-08" },
            }),
        ]),
        { features: [baselines()] },
    );

describe("baselines()", () => {
    it("loads, sets, snapshots and removes a task's baseline", () => {
        const m = model();
        expect(m.get("task-by", { id: "m" })?.baseline).toEqual({
            start: "2026-12-08",
            end: "2026-12-08",
        });
        m.run("task.set-baseline", { taskId: "a" });
        expect(m.get("task-by", { id: "a" })?.baseline).toEqual({
            start: "2026-12-01",
            end: "2026-12-03",
        });
        m.run("task.set-baseline", {
            taskId: "a",
            baseline: { start: "2026-11-30", end: "2026-12-02" },
        });
        expect(m.get("task-by", { id: "a" })?.baseline?.start).toBe(
            "2026-11-30",
        );
        m.run("task.set-baseline", { taskId: "a", baseline: null });
        expect(m.get("task-by", { id: "a" })).not.toHaveProperty("baseline");
        expect(
            m.run("task.set-baseline", {
                taskId: "a",
                baseline: { start: "2026-12-05", end: "2026-12-01" },
            }),
        ).toMatchObject({
            ok: false,
            error: { code: "invalid_payload", path: "/baseline" },
        });
    });

    it("snapshots the whole project in one step", () => {
        const m = model();
        let events = 0;
        m.subscribe(() => events++);
        expect(m.run("project.set-baseline", {})).toEqual({
            ok: true,
            value: { taskIds: ["a", "m"] },
        });
        expect(events).toBe(1);
        expect(m.get("task-by", { id: "m" })?.baseline).toEqual({
            start: "2026-12-10",
            end: "2026-12-10",
        });
    });

    it("places the baseline beside the bar, and writes it back in gantt-json", () => {
        const m = model();
        m.run("task.set-baseline", {
            taskId: "a",
            baseline: { start: "2026-12-02", end: "2026-12-05" },
        });
        const bar = m.get("bar-by", { taskId: "a" });
        expect(m.get("baseline-bar-by", { taskId: "a" })).toEqual({
            taskId: "a",
            inlineStart: (bar?.inlineStart ?? 0) + 40,
            width: 120,
            row: 1,
        });
        expect(m.get("baseline-bar-by", { taskId: "p" })).toBeUndefined();
        expect(m.get("gantt-json").tasks[1]?.baseline).toEqual({
            start: "2026-12-02",
            end: "2026-12-05",
        });
    });
});
