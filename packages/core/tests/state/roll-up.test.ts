import { describe, expect, it } from "vitest";
import type { GanttTask } from "../../src/index";
import { createGanttModel } from "../../src/model/gantt-model";
import { work } from "../../src/state/derived";
import { dayOf, random, summary, task } from "../fixture";

/** A random tree of summaries and dated tasks. */
function randomTree(next: () => number, size: number): GanttTask[] {
    const tasks: GanttTask[] = [summary("s0")];
    const summaries = ["s0"];
    for (let i = 1; i < size; i++) {
        const parentId = summaries[
            Math.floor(next() * summaries.length)
        ] as string;
        if (next() < 0.25) {
            tasks.push(summary(`s${i}`, { parentId }));
            summaries.push(`s${i}`);
        } else {
            const start = Math.floor(next() * 60);
            tasks.push(
                task(
                    `t${i}`,
                    dayOf(start),
                    dayOf(start + 1 + Math.floor(next() * 9)),
                    { parentId },
                ),
            );
        }
    }
    return tasks;
}

/** Every summary's span, computed from scratch by a fresh model. */
function fullSpans(tasks: readonly GanttTask[]) {
    const fresh = createGanttModel({ version: 1, tasks });
    return tasks
        .filter((one) => one.type === "summary")
        .map((one) => [one.id, fresh.get("task-span-by", { taskId: one.id })]);
}

describe("the summary roll-up (D9)", () => {
    it("equals a full recompute after random moves, resizes and type changes (1 000 seeded documents)", () => {
        for (let seed = 1; seed <= 1000; seed++) {
            const next = random(seed);
            const model = createGanttModel({
                version: 1,
                tasks: randomTree(next, 12),
            });
            const leaves = model.state.tasks
                .filter((one) => one.type === "task")
                .map((one) => one.id);
            fullSpans(model.state.tasks); // warm nothing: each step below checks the incremental one
            model.get("task-span-by", { taskId: "s0" });
            for (let step = 0; step < 4 && leaves.length > 0; step++) {
                const id = leaves[Math.floor(next() * leaves.length)] as string;
                const r = next();
                if (r < 0.5)
                    model.run("task.move", {
                        taskId: id,
                        delta: { days: Math.floor(next() * 40) - 20 },
                    });
                else if (r < 0.8)
                    model.run("task.resize", {
                        taskId: id,
                        edge: "end",
                        to: dayOf(70 + Math.floor(next() * 10)),
                    });
                else
                    model.run("task.update", {
                        taskId: id,
                        fields: { type: "milestone", end: null },
                    });
            }
            const incremental = model.state.tasks
                .filter((one) => one.type === "summary")
                .map((one) => [
                    one.id,
                    model.get("task-span-by", { taskId: one.id }),
                ]);
            expect(incremental, `seed ${seed}`).toEqual(
                fullSpans(model.state.tasks),
            );
        }
    });

    it("recomputes only the ancestors of a moved child (work count)", () => {
        // a deep branch of 6 summaries, each with 50 tasks
        const tasks: GanttTask[] = [];
        for (let level = 0; level < 6; level++) {
            tasks.push(
                summary(
                    `s${level}`,
                    level ? { parentId: `s${level - 1}` } : {},
                ),
            );
            for (let i = 0; i < 50; i++) {
                tasks.push(
                    task(
                        `t${level}-${i}`,
                        dayOf(10 + (i % 5)),
                        dayOf(12 + (i % 5)),
                        { parentId: `s${level}` },
                    ),
                );
            }
        }
        // and a thousand tasks elsewhere, never visited
        tasks.push(summary("other"));
        for (let i = 0; i < 1000; i++) {
            tasks.push(
                task(`o${i}`, dayOf(i % 30), dayOf(31), { parentId: "other" }),
            );
        }
        const model = createGanttModel({ version: 1, tasks });
        model.get("task-span-by", { taskId: "s0" });
        // extending its parent's extreme: one visit per ancestor (and the root)
        work.spans = 0;
        model.run("task.move", { taskId: "t5-2", delta: { days: 100 } });
        model.get("task-span-by", { taskId: "s0" });
        expect(work.spans).toBeLessThanOrEqual(7);
        // leaving an extreme: a rescan of the parents' children it was the extreme of, never O(n)
        work.spans = 0;
        model.run("task.move", { taskId: "t5-2", delta: { days: -100 } });
        model.get("task-span-by", { taskId: "s0" });
        expect(work.spans).toBeLessThanOrEqual(7 * 52);
    });

    it("gives no bar to a summary whose last dated child moved out (E15)", () => {
        const model = createGanttModel(
            {
                version: 1,
                tasks: [
                    summary("s"),
                    summary("t"),
                    task("a", "2026-12-01", "2026-12-02", { parentId: "s" }),
                ],
            },
            { features: [] },
        );
        expect(model.get("bar-by", { taskId: "s" })).toBeDefined();
        model.run("task.remove", { taskId: "a" });
        expect(model.get("bar-by", { taskId: "s" })).toBeUndefined();
        expect(model.get("task-span-by", { taskId: "s" })).toBeUndefined();
    });
});
