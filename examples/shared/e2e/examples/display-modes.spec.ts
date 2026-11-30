import { expect, test } from "@playwright/test";
import { bar, link, openExample, taskPart } from "../helpers";

// The display-modes recipe: the chart only, the list only, or both; and a separator that sets the
// list's width by keyboard and by pointer.

test("shows the chart only, the list only, or both", async ({ page }) => {
    const stage = await openExample(page, "display-modes");
    await stage.getByText("Chart", { exact: true }).click();
    await expect(taskPart(stage, "design", "cell")).toBeHidden();
    await expect(bar(stage, "design")).toBeVisible();
    await stage.getByText("List", { exact: true }).click();
    await expect(taskPart(stage, "design", "cell")).toBeVisible();
    await expect(bar(stage, "design")).toBeHidden();
    await stage.getByText("Both", { exact: true }).click();
    await expect(bar(stage, "design")).toBeVisible();
});

test("keeps the links on their bars across a mode switch and a resize", async ({
    page,
}) => {
    const stage = await openExample(page, "display-modes");
    // a link's offset from its predecessor's bar: the same whatever the list's width (the engine
    // measures it on its own, with no commit)
    const offset = async () => {
        const a = await link(stage, "design-build").boundingBox();
        const b = await bar(stage, "design").boundingBox();
        return Math.round((a?.x ?? 0) - (b?.x ?? 0));
    };
    const before = await offset();
    await stage.getByText("Chart", { exact: true }).click();
    await expect(taskPart(stage, "design", "cell")).toBeHidden();
    await expect.poll(offset).toBe(before);
    await stage.getByText("Both", { exact: true }).click();
    await expect(taskPart(stage, "design", "cell")).toBeVisible();
    await expect.poll(offset).toBe(before);
    const separator = stage.getByRole("separator", { name: "Task list width" });
    await separator.focus();
    await page.keyboard.press("Shift+ArrowRight");
    await expect(separator).toHaveAttribute("aria-valuenow", "288");
    await expect.poll(offset).toBe(before);
});

test("resizes the list with the separator", async ({ page }) => {
    const stage = await openExample(page, "display-modes");
    const cell = taskPart(stage, "design", "cell");
    const width = async () => (await cell.boundingBox())?.width ?? 0;
    const separator = stage.getByRole("separator", { name: "Task list width" });
    await expect(separator).toHaveAttribute("aria-valuenow", "240");
    await separator.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(separator).toHaveAttribute("aria-valuenow", "272");
    expect(await width()).toBeCloseTo(272, 0);
    const box = await separator.boundingBox();
    const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
    const y = (box?.y ?? 0) + 100;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 60, y, { steps: 5 });
    await page.mouse.up();
    await expect(separator).toHaveAttribute("aria-valuenow", "212");
    // the bars stay on their days: the engine measured the new list width
    const day = stage.locator(
        '[data-gantt-part="scale-cell"][data-unit="day"][data-date="2026-12-01"]',
    );
    // measured in the frame the list's cells resized in (or the next): poll
    await expect
        .poll(async () => {
            const a = await day.boundingBox();
            const b = await bar(stage, "design").boundingBox();
            return Math.abs((a?.x ?? 0) - (b?.x ?? 0));
        })
        .toBeLessThanOrEqual(1);
});
