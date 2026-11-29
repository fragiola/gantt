import { expect, test } from "@playwright/test";
import { focused, openExample, row, taskPart } from "../helpers";

// The context menu recipe: a right click on a task, or Shift+F10 on a focused cell, opens the
// app's menu; its items run commands; Escape closes it and puts the focus back.

test("deletes a task from its context menu", async ({ page }) => {
    const stage = await openExample(page, "context-menu");
    await taskPart(stage, "build", "cell").click({ button: "right" });
    const menu = stage.getByRole("menu", { name: "Task actions" });
    await expect(menu).toBeVisible();
    await expect(
        menu.getByRole("menuitem", { name: "Add task below" }),
    ).toBeFocused();
    await menu.getByRole("menuitem", { name: "Delete task" }).click();
    await expect(menu).toBeHidden();
    await expect(row(stage, "build")).toHaveCount(0);
});

test("opens by keyboard, walks its items and closes with Escape", async ({
    page,
}) => {
    const stage = await openExample(page, "context-menu");
    await taskPart(stage, "design", "cell").focus();
    await page.keyboard.press("Shift+F10");
    const menu = stage.getByRole("menu", { name: "Task actions" });
    await expect(menu).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await expect(
        menu.getByRole("menuitem", { name: "Mark complete" }),
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect
        .poll(() => focused(page))
        .toMatchObject({
            part: "cell",
            taskId: "design",
        });
    // a summary cannot be marked complete: refused, so disabled
    await taskPart(stage, "plan", "cell").focus();
    await page.keyboard.press("Shift+F10");
    await expect(
        menu.getByRole("menuitem", { name: "Mark complete" }),
    ).toBeDisabled();
});
