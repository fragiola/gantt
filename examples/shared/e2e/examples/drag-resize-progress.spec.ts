import { expect, test } from "@playwright/test";
import { bar, drag, openExample, pointIn, settled, taskPart } from "../helpers";

// drag(): a pointer moves a bar, a resize handle moves one end, the progress handle sets the
// progress, each with one command on the drop; the keyboard grabs a bar (Space), moves it a day
// per arrow, resizes its end (Shift+arrows), drops it (Enter) or cancels (Escape). Days are 40 px.

const dates = (scope: Parameters<typeof taskPart>[0], id: string) =>
    taskPart(scope, id, "cell").nth(1);

test("moves a bar two days by pointer, its summary and its preview following", async ({
    page,
}) => {
    const stage = await openExample(page, "drag-resize-progress");
    await expect(dates(stage, "build")).toHaveText("Dec 7 – Dec 11");
    const from = await pointIn(bar(stage, "build"));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 10, from.y, { steps: 3 });
    await page.mouse.move(from.x + 82, from.y, { steps: 8 });
    await expect(bar(stage, "build")).toHaveAttribute("data-dragging", "");
    await expect(
        stage.locator('[data-gantt-part="drag-preview"]'),
    ).toContainText("Dec 9 – Dec 13");
    // nothing is committed while it moves
    await expect(dates(stage, "build")).toHaveText("Dec 7 – Dec 11");
    await page.mouse.up();
    await expect(dates(stage, "build")).toHaveText("Dec 9 – Dec 13");
    await expect(dates(stage, "deliver")).toHaveText("Dec 9 – Dec 15");
    await expect(stage.getByRole("status")).toHaveText("Build: Dec 9 – Dec 13");
    await expect(stage.locator('[data-gantt-part="drag-preview"]')).toHaveCount(
        0,
    );
});

test("resizes a bar's end and sets its progress by their handles", async ({
    page,
}) => {
    const stage = await openExample(page, "drag-resize-progress");
    const end = taskPart(stage, "build", "resize-handle").and(
        stage.locator('[data-edge="end"]'),
    );
    const at = await pointIn(end);
    await drag(page, at, { x: at.x + 80, y: at.y });
    await expect(dates(stage, "build")).toHaveText("Dec 7 – Dec 13");

    await stage.locator('[data-gantt-part="row"][data-task-id="test"]').hover();
    const handle = await pointIn(taskPart(stage, "test", "progress-handle"));
    const box = await bar(stage, "test").boundingBox();
    await drag(page, handle, {
        x: (box?.x ?? 0) + (box?.width ?? 0) / 2,
        y: handle.y,
    });
    await expect(stage.getByRole("status")).toHaveText("Test is 50% done.");
});

test("grabs, moves, resizes and drops a bar by keyboard; Escape cancels", async ({
    page,
}) => {
    const stage = await openExample(page, "drag-resize-progress");
    const cell = taskPart(stage, "build", "timeline-cell");
    await cell.focus();
    await page.keyboard.press("Space");
    await expect(bar(stage, "build")).toHaveAttribute("data-grabbed", "");
    await expect(stage.getByRole("status")).toContainText("Grabbed Build");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Shift+ArrowRight");
    await page.keyboard.press("Enter");
    await expect(dates(stage, "build")).toHaveText("Dec 8 – Dec 13");
    await expect(bar(stage, "build")).not.toHaveAttribute("data-grabbed", "");

    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Escape");
    await settled(page);
    await expect(dates(stage, "build")).toHaveText("Dec 8 – Dec 13");
    await expect(stage.getByRole("status")).toContainText("Cancelled");
});
