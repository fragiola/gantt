import { expect, test } from "@playwright/test";
import { bar, openExample, taskPart, treegrid } from "../helpers";

// Right to left: time runs from the right (a later task's bar is to the left of an earlier one's),
// the list sticks to the right, the links' layer is mirrored by the engine, and a grabbed bar's
// arrow keys follow the reading order (Left is later).

test("runs time from the right, the list at the inline start", async ({
    page,
}) => {
    const stage = await openExample(page, "rtl");
    expect(
        await treegrid(stage).evaluate((el) => getComputedStyle(el).direction),
    ).toBe("rtl");
    const design = await bar(stage, "design").boundingBox();
    const build = await bar(stage, "build").boundingBox();
    expect(build?.x ?? 0).toBeLessThan(design?.x ?? 0);
    const cell = await taskPart(stage, "design", "cell").boundingBox();
    expect(cell?.x ?? 0).toBeGreaterThan(design?.x ?? 0);
    await expect(stage.locator('[data-gantt-part="links"]')).toHaveCSS(
        "transform",
        "matrix(-1, 0, 0, 1, 0, 0)",
    );
});

test("a grabbed bar moves later with Left, in reading order", async ({
    page,
}) => {
    const stage = await openExample(page, "rtl");
    const before = await bar(stage, "build").boundingBox();
    await taskPart(stage, "build", "timeline-cell").focus();
    await page.keyboard.press("Space");
    await expect(bar(stage, "build")).toHaveAttribute("data-grabbed", "");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Enter");
    await expect(bar(stage, "build")).not.toHaveAttribute("data-grabbed", "");
    await expect
        .poll(async () => (await bar(stage, "build").boundingBox())?.x)
        .toBeLessThan((before?.x ?? 0) - 20);
});
