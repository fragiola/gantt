import { expect, test } from "@playwright/test";
import { bar, openExample, pointIn, row, taskPart } from "../helpers";

// linking(): a drag from a bar's finish handle to another bar makes a link (its type from the
// ends), with its preview in the links' layer; by keyboard, Enter on a timeline cell starts from
// its finish, Down picks the next row, Enter makes the link.

const links = (scope: Parameters<typeof row>[0]) =>
    scope.locator('[data-gantt-part="link"]');

test("draws a link by pointer, from a finish handle to a bar", async ({
    page,
}) => {
    const stage = await openExample(page, "linking");
    await expect(links(stage)).toHaveCount(2);
    await row(stage, "design").hover();
    const from = await pointIn(
        taskPart(stage, "design", "link-handle").and(
            stage.locator('[data-end="finish"]'),
        ),
    );
    const to = await pointIn(bar(stage, "build"), 0.1);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 10, from.y + 10, { steps: 3 });
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await expect(
        stage.locator(
            '[data-gantt-part="links"] [data-gantt-part="link-preview"]',
        ),
    ).toBeAttached();
    await page.mouse.up();
    await expect(links(stage)).toHaveCount(3);
    await expect(stage.getByRole("status")).toContainText("Design → Build");
});

test("draws a link by keyboard: Enter, Down, Enter", async ({ page }) => {
    const stage = await openExample(page, "linking");
    await taskPart(stage, "design", "timeline-cell").focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(links(stage)).toHaveCount(3);
    await expect(stage.getByRole("status")).toContainText("Design → Content");
});
