import { expect, test } from "@playwright/test";
import { bar, openExample } from "../helpers";

// The tooltips recipe: hovering a bar shows the app's tooltip with its task's name and dates.

test("shows a task's name, dates and progress on hover", async ({ page }) => {
    const stage = await openExample(page, "tooltips");
    await bar(stage, "build").hover();
    const tooltip = page.getByRole("tooltip");
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText("Build");
    await expect(tooltip).toContainText("Dec 7 – Dec 11");
    await expect(tooltip).toContainText("20% done");
});
