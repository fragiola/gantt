import { createGanttModel } from "@fragiola/gantt-react";
import { describe, expect, it } from "vitest";
import {
    largeProject,
    launchPlan,
    type Types,
} from "../src/examples/_kit/data";
import {
    dateFormat,
    datesOf,
    dayAfter,
    dayBefore,
    durationOf,
    isWeekend,
    labelOf,
} from "../src/examples/_kit/format";
import { restoreCommands } from "../src/examples/_kit/undo";

// The kit's text and data: its formatters are kept (a row formats its dates on every render), a
// task's dates show its last day (the end is exclusive), the large project is 10 000 tasks and
// 10 000 links, and undo's restore commands put a state back.

describe("the kit's text", () => {
    it("keeps one formatter per locale and options", () => {
        const first = dateFormat("en-US", { month: "short" });
        expect(dateFormat("en-US", { month: "short" })).toBe(first);
        expect(dateFormat("pt-BR", { month: "short" })).not.toBe(first);
    });

    it("shows a task's last day, a milestone's date and a summary's span", () => {
        const model = createGanttModel<Types>(launchPlan());
        const task = (id: string) => model.get("task-by", { id });
        expect(datesOf(model, task("design") as never)).toBe("Dec 1 – Dec 3");
        expect(datesOf(model, task("launch") as never)).toBe("Dec 16");
        expect(datesOf(model, task("plan") as never)).toBe("Dec 1 – Dec 6");
        expect(durationOf(task("design") as never)).toBe("3 days");
        expect(dayBefore("2026-12-01")).toBe("2026-11-30");
        expect(dayAfter("2026-12-31")).toBe("2027-01-01");
    });

    it("labels a cell from its Intl parts, and knows a weekend day", () => {
        const model = createGanttModel<Types>(launchPlan());
        const [months, days] = model.get("scale-cells", {
            from: Date.UTC(2026, 11, 5),
            to: Date.UTC(2026, 11, 7),
        });
        expect(labelOf(months?.[0] as never)).toBe("Dec 2026");
        expect(days?.map((cell) => [labelOf(cell), isWeekend(cell)])).toEqual([
            ["5", true],
            ["6", true],
        ]);
    });
});

describe("the kit's data", () => {
    it("builds a large project of 10 000 tasks and 10 000 links that loads", () => {
        const doc = largeProject();
        expect(doc.tasks).toHaveLength(10_000);
        expect(doc.links).toHaveLength(10_000);
        const model = createGanttModel<Types>(doc);
        expect(model.get("rows")).toHaveLength(10_000);
    });
});

describe("undo's restore commands", () => {
    it("put back a move, a removal and an added link, in one batch", () => {
        const model = createGanttModel<Types>(launchPlan());
        const then = model.state;
        model.run("task.move", { taskId: "design", delta: { days: 1 } });
        model.run("task.remove", { taskId: "test" });
        model.run("link.add", {
            link: {
                fromTaskId: "design",
                toTaskId: "content",
                type: "start-to-start",
            },
        });
        const result = model.run("batch", {
            commands: restoreCommands(model.state, then),
        });
        expect(result.ok).toBe(true);
        expect(model.get("task-by", { id: "design" })?.start).toBe(
            "2026-12-01",
        );
        expect(model.get("task-by", { id: "test" })?.parentId).toBe("deliver");
        expect(model.get("children-by", { taskId: "deliver" })).toEqual([
            "build",
            "test",
        ]);
        expect(model.state.links.map((link) => link.id).sort()).toEqual(
            then.links.map((link) => link.id).sort(),
        );
    });
});
