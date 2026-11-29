// Benches (Issue #4) at 10k tasks: project.schedule over a 10k-task chain; the critical path. A
// report: each prints its median and never fails for time.
import { test } from "vitest";
import { criticalPath } from "../../src/critical-path/index";
import { createGanttModel } from "../../src/model/gantt-model";
import { scheduling } from "../../src/scheduling/index";
import { median } from "../bench/median";
import { dayOf, doc, largeDocument, link, task } from "../fixture";

test("project.schedule over 10k chained tasks", () => {
    const tasks = Array.from({ length: 10_000 }, (_, i) =>
        task(`t${i}`, dayOf(0), dayOf(1)),
    );
    const links = Array.from({ length: 9_999 }, (_, i) =>
        link(`l${i}`, `t${i}`, `t${i + 1}`),
    );
    const model = createGanttModel(doc(tasks, links), {
        features: [scheduling({ mode: "strict" })],
    });
    let shift = 1;
    median(
        () => {
            // a new start for the chain's head, then the whole chain again
            shift = -shift;
            model.run("task.move", { taskId: "t0", delta: { days: shift } });
            return model.run("project.schedule", {});
        },
        { runs: 11, warmup: 2, label: "project.schedule (10k chain)" },
    );
});

test("the critical path at 10k tasks and 10k links", () => {
    const model = createGanttModel(largeDocument(100, 100), {
        features: [scheduling(), criticalPath()],
    });
    let day = 1;
    median(
        () => {
            // a new state each run: the memo cannot answer
            model.run("task.move", {
                taskId: "t0-0",
                delta: { days: -day },
            });
            day = -day;
            return model.get("critical-tasks");
        },
        { runs: 11, warmup: 2, label: "critical path (10k + 10k)" },
    );
});
