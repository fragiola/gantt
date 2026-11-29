import { expect, test } from "@playwright/test";
import { bar, openExample, row, taskPart } from "../helpers";

// The task editor recipe: a click on a task opens the app's dialog; saving renames it and moves its
// dates in one batch; a finish before the start is refused and changes nothing.

test("edits a task's name and dates in the app's dialog", async ({ page }) => {
    const stage = await openExample(page, "task-editor");
    await bar(stage, "build").click();
    const dialog = page.getByRole("dialog", { name: "Edit task" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Name")).toHaveValue("Build");
    await dialog.getByLabel("Name").fill("Build the site");
    await dialog.getByLabel("Finish").fill("2026-12-12");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();
    await expect(row(stage, "build")).toContainText("Build the site");
    await expect(taskPart(stage, "build", "cell").nth(1)).toHaveText(
        "Dec 7 – Dec 12",
    );
});

test("refuses a finish before the start, changing nothing", async ({
    page,
}) => {
    const stage = await openExample(page, "task-editor");
    await taskPart(stage, "test", "cell").first().focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Edit task" });
    await dialog.getByLabel("Name").fill("Renamed");
    await dialog.getByLabel("Finish").fill("2026-12-01");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(row(stage, "test")).toContainText("Test");
    await expect(row(stage, "test")).not.toContainText("Renamed");
});
