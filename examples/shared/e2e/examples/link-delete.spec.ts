import { expect, test } from "@playwright/test";
import { link, openExample } from "../helpers";

// The link-delete recipe: a click on a link selects it; the app's button (or Delete) removes it.

test("selects a link by a click and deletes it", async ({ page }) => {
    const stage = await openExample(page, "link-delete");
    await link(stage, "build-test").dispatchEvent("click");
    const remove = stage.getByRole("button", {
        name: "Delete link from Build to Test",
    });
    await expect(remove).toBeFocused();
    await remove.click();
    await expect(link(stage, "build-test")).toHaveCount(0);
    await expect(stage.locator('[data-gantt-part="link"]')).toHaveCount(3);
});

test("deletes the selected link with the Delete key", async ({ page }) => {
    const stage = await openExample(page, "link-delete");
    await link(stage, "design-build").dispatchEvent("click");
    await expect(stage.getByRole("status")).toHaveText(
        "Link from Design to Build",
    );
    await page.keyboard.press("Delete");
    await expect(link(stage, "design-build")).toHaveCount(0);
});
