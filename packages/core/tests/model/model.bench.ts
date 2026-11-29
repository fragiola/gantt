// Benches (Issue #3) at 10k tasks and 10k links: a model load ≤ 30 ms; one task.move with its
// roll-up ≤ 1 ms. Each budget is the median, about twice a developer machine's.
import { expect, test } from "vitest";
import { createGanttModel } from "../../src/model/gantt-model";
import { work } from "../../src/state/derived";
import { budget, median } from "../bench/median";
import { largeDocument } from "../fixture";

const json = largeDocument(100, 100);

test("model load: 10k tasks and 10k links, ≤ 30 ms", () => {
    expect(json.tasks.length).toBeGreaterThanOrEqual(10_000);
    expect(json.links?.length).toBeGreaterThanOrEqual(9_999);
    const ms = median(() => createGanttModel(json), {
        runs: 11,
        warmup: 2,
        label: "model load (10k + 10k)",
    });
    budget(ms, 30);
});

test("one task.move with its roll-up: ≤ 1 ms, visiting its ancestors only", () => {
    const model = createGanttModel(json);
    model.get("bar-by", { taskId: "g50" });
    let day = 1;
    const ms = median(
        () => {
            model.run("task.move", { taskId: "t50-50", delta: { days: day } });
            day = -day;
            return model.get("bar-by", { taskId: "g50" });
        },
        { runs: 101, warmup: 10, label: "task.move with roll-up (10k)" },
    );
    budget(ms, 1);
    work.spans = 0;
    model.run("task.move", { taskId: "t50-50", delta: { days: 0 } });
    model.get("bar-by", { taskId: "g50" });
    expect(work.spans).toBeLessThan(250);
});
