import { expect, test } from "@playwright/test";
import { bar, focused, openExample, ROOT, row, rowIds } from "../helpers";

// The toolbar recipe: buttons outside the chart run commands on its model, disabled when the
// model would refuse them.

test("adds, deletes, collapses and expands from the toolbar", async ({
    page,
}) => {
    const stage = await openExample(page, "toolbar");
    const toolbar = stage.getByRole("toolbar", { name: "Plan" });
    await expect(
        toolbar.getByRole("button", { name: "Delete" }),
    ).toBeDisabled();
    await bar(stage, "build").click();
    await toolbar.getByRole("button", { name: "Delete" }).click();
    await expect(row(stage, "build")).toHaveCount(0);

    await bar(stage, "design").click();
    await toolbar.getByRole("button", { name: "Add task" }).click();
    const ids = await rowIds(stage);
    const added = ids[ids.indexOf("design") + 1] ?? "";
    await expect(row(stage, added)).toContainText("New task");
    await expect.poll(async () => (await focused(page)).taskId).toBe(added);

    await toolbar.getByRole("button", { name: "Collapse all" }).click();
    expect(await rowIds(stage)).toEqual(["plan", "deliver", "launch"]);
    await toolbar.getByRole("button", { name: "Expand all" }).click();
    expect((await rowIds(stage)).length).toBeGreaterThan(3);
});

test("indents and outdents the selected task", async ({ page }) => {
    const stage = await openExample(page, "toolbar");
    const toolbar = stage.getByRole("toolbar", { name: "Plan" });
    await row(stage, "launch").locator('[data-gantt-part="cell"]').click();
    await expect(
        toolbar.getByRole("button", { name: "Outdent" }),
    ).toBeDisabled();
    await toolbar.getByRole("button", { name: "Indent" }).click();
    await expect(row(stage, "launch")).toHaveAttribute("aria-level", "2");
    await toolbar.getByRole("button", { name: "Outdent" }).click();
    await expect(row(stage, "launch")).toHaveAttribute("aria-level", "1");
});

test("keeps one tab stop when the focused task is deleted from the toolbar", async ({
    page,
}) => {
    const stage = await openExample(page, "toolbar");
    const toolbar = stage.getByRole("toolbar", { name: "Plan" });
    const tabStops = stage.locator(`${ROOT} [role="gridcell"][tabindex="0"]`);
    // the keyboard is on the task, which the toolbar then removes from outside the chart
    await row(stage, "build").locator('[data-gantt-part="cell"]').click();
    await expect.poll(async () => (await focused(page)).taskId).toBe("build");
    await toolbar.getByRole("button", { name: "Delete" }).click();
    await expect(row(stage, "build")).toHaveCount(0);
    await expect(tabStops).toHaveCount(1);
    // Tab from the toolbar enters the chart, on that cell
    await toolbar.locator("button:not([disabled])").last().focus();
    await page.keyboard.press("Tab");
    await expect(tabStops).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect.poll(async () => (await focused(page)).part).toMatch(/cell$/);
});
