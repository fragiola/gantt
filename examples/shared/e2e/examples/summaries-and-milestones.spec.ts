import { expect, test } from "@playwright/test";
import { bar, openExample, row, rowIds } from "../helpers";

// A summary's bar spans its children (the roll-up), a milestone is a point, and a summary's rows
// collapse and expand by keyboard on its first cell.

test("a summary's bar spans its children", async ({ page }) => {
    const stage = await openExample(page, "summaries-and-milestones");
    const summary = await bar(stage, "discovery").boundingBox();
    const first = await bar(stage, "interviews").boundingBox();
    const last = await bar(stage, "research").boundingBox();
    expect(Math.abs((summary?.x ?? 0) - (first?.x ?? 0))).toBeLessThanOrEqual(
        1,
    );
    const end = (last?.x ?? 0) + (last?.width ?? 0);
    const summaryEnd = (summary?.x ?? 0) + (summary?.width ?? 0);
    // the brief milestone ends the phase a day after research
    expect(summaryEnd).toBeGreaterThanOrEqual(end - 1);
    await expect(bar(stage, "brief")).toHaveAttribute("data-milestone", "");
    await expect(bar(stage, "discovery")).toHaveAttribute("data-summary", "");
});

test("nested summaries collapse with Left and expand with Right", async ({
    page,
}) => {
    const stage = await openExample(page, "summaries-and-milestones");
    await row(stage, "engineering").locator('[data-gantt-part="cell"]').focus();
    await page.keyboard.press("ArrowLeft");
    await expect(row(stage, "engineering")).toHaveAttribute(
        "aria-expanded",
        "false",
    );
    expect(await rowIds(stage)).not.toContain("backend");
    await page.keyboard.press("ArrowRight");
    await expect(row(stage, "backend")).toHaveAttribute("aria-level", "2");
    await expect(row(stage, "api")).toHaveAttribute("aria-level", "3");
});
