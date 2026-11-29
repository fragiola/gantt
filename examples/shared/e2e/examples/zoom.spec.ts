import { expect, type Locator, test } from "@playwright/test";
import { openExample, settled } from "../helpers";

// zoom(): the buttons (by pointer and by keyboard) step the cell width and the levels; Ctrl and the
// wheel zoom anchored at the pointer: the date under it stays under it, within a cell.

const lowest = (scope: Locator) =>
    scope.locator('[data-gantt-part="scale-row"]').last();

test("zooms in and out with the buttons, by pointer and by keyboard", async ({
    page,
}) => {
    const stage = await openExample(page, "zoom");
    await expect(stage.getByRole("status")).toHaveText("Days, 32 px");
    await stage.getByRole("button", { name: "Zoom in" }).click();
    await expect(stage.getByRole("status")).not.toHaveText("Days, 32 px");
    const width = async () =>
        (
            await lowest(stage)
                .locator('[data-gantt-part="scale-cell"]')
                .first()
                .boundingBox()
        )?.width ?? 0;
    expect(await width()).toBeGreaterThan(32);
    // the keyboard: the button is a button
    await stage.getByRole("button", { name: "Zoom out" }).focus();
    // Enter on the focused button steps the cell width down, then into the weeks
    for (let i = 0; i < 20; i++) {
        if (
            (await stage.getByRole("status").textContent())?.startsWith("Weeks")
        )
            break;
        await page.keyboard.press("Enter");
    }
    await expect(stage.getByRole("status")).toContainText("Weeks");
    await expect(lowest(stage)).toHaveAttribute("data-unit", "week");
});

test("Ctrl+wheel zooms anchored at the pointer", async ({ page }) => {
    const stage = await openExample(page, "zoom");
    const day = lowest(stage).locator(
        '[data-gantt-part="scale-cell"][data-date="2026-12-10"]',
    );
    const box = await day.boundingBox();
    const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
    const y = (box?.y ?? 0) + 200;
    await page.mouse.move(x, y);
    await page.keyboard.down("Control");
    for (let i = 0; i < 4; i++) {
        await page.mouse.wheel(0, -120);
        await settled(page);
    }
    await page.keyboard.up("Control");
    await settled(page);
    await expect(stage.getByRole("status")).not.toHaveText("Days, 32 px");
    // the day under the pointer is still under it
    const after = await lowest(stage)
        .locator('[data-gantt-part="scale-cell"][data-date="2026-12-10"]')
        .boundingBox();
    expect(after).not.toBeNull();
    expect(x).toBeGreaterThanOrEqual((after?.x ?? 0) - 1);
    expect(x).toBeLessThanOrEqual((after?.x ?? 0) + (after?.width ?? 0) + 1);
});
