import { expect, test } from "@playwright/test";
import { bar, drag, openExample, pointIn, row, taskPart } from "../helpers";

// scheduling() and criticalPath(): a moved task pushes its successors in the same step, and the
// critical tasks (no slack) carry data-critical.

const text = (scope: Parameters<typeof bar>[0], id: string) =>
    taskPart(scope, id, "cell").nth(1);

test("marks the critical path, and tells the others' slack", async ({
    page,
}) => {
    const stage = await openExample(page, "auto-scheduling");
    for (const id of ["spec", "backend", "integrate", "review"]) {
        await expect(row(stage, id), id).toHaveAttribute("data-critical", "");
    }
    await expect(row(stage, "frontend")).not.toHaveAttribute(
        "data-critical",
        "",
    );
    await expect(text(stage, "frontend")).toHaveText(
        "Dec 4 – Dec 8 · 2d slack",
    );
});

test("a task moved later pushes its successors", async ({ page }) => {
    const stage = await openExample(page, "auto-scheduling");
    await expect(text(stage, "integrate")).toContainText("Dec 11 – Dec 14");
    const from = await pointIn(bar(stage, "spec"));
    await drag(page, from, { x: from.x + 2 * 40 + 2, y: from.y });
    await expect(text(stage, "spec")).toContainText("Dec 3 – Dec 5");
    await expect(text(stage, "backend")).toContainText("Dec 6 – Dec 12");
    await expect(text(stage, "integrate")).toContainText("Dec 13 – Dec 16");
});
