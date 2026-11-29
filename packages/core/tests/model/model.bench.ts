// Benches (Issue #3) at 10k tasks and 10k links: a model load; one task.move with its roll-up. A
// report: each prints its median and never fails for time.
import { expect, test } from "vitest";
import { createGanttModel } from "../../src/model/gantt-model";
import { work } from "../../src/state/derived";
import { median } from "../bench/median";
import { largeDocument } from "../fixture";

const json = largeDocument(100, 100);

test("model load: 10k tasks and 10k links", () => {
    expect(json.tasks.length).toBeGreaterThanOrEqual(10_000);
    expect(json.links?.length).toBeGreaterThanOrEqual(9_999);
    median(() => createGanttModel(json), {
        runs: 11,
        warmup: 2,
        label: "model load (10k + 10k)",
    });
});

test("one task.move with its roll-up, visiting its ancestors only", () => {
    const model = createGanttModel(json);
    model.get("bar-by", { taskId: "g50" });
    let day = 1;
    median(
        () => {
            model.run("task.move", { taskId: "t50-50", delta: { days: day } });
            day = -day;
            return model.get("bar-by", { taskId: "g50" });
        },
        { runs: 101, warmup: 10, label: "task.move with roll-up (10k)" },
    );
    work.spans = 0;
    model.run("task.move", { taskId: "t50-50", delta: { days: 0 } });
    model.get("bar-by", { taskId: "g50" });
    expect(work.spans).toBeLessThan(250);
});
