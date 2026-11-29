import { expect, test } from "@playwright/test";
import {
    bar,
    link,
    openExample,
    row,
    rowIds,
    taskPart,
    treegrid,
} from "../helpers";

// The first chart: a named treegrid of the project's rows in document order, a bar per task, the
// links between them; a summary's toggle collapses its rows.

test("shows the rows in order, their bars and their links", async ({
    page,
}) => {
    const stage = await openExample(page, "getting-started");
    await expect(treegrid(stage, "Website launch")).toBeVisible();
    expect(await rowIds(stage)).toEqual([
        "plan",
        "design",
        "content",
        "deliver",
        "build",
        "test",
        "launch",
    ]);
    await expect(row(stage, "design")).toHaveAttribute("aria-level", "2");
    await expect(row(stage, "plan")).toHaveAttribute("aria-expanded", "true");
    await expect(bar(stage, "design")).toBeVisible();
    await expect(bar(stage, "launch")).toHaveAttribute("data-milestone", "");
    await expect(link(stage, "design-build")).toHaveAttribute(
        "data-link-type",
        "finish-to-start",
    );
    await expect(stage.locator('[data-gantt-part="link"]')).toHaveCount(4);
});

test("a summary's toggle collapses and expands its rows", async ({ page }) => {
    const stage = await openExample(page, "getting-started");
    await taskPart(stage, "plan", "toggle").click();
    await expect(row(stage, "plan")).toHaveAttribute("aria-expanded", "false");
    expect(await rowIds(stage)).toEqual([
        "plan",
        "deliver",
        "build",
        "test",
        "launch",
    ]);
    await taskPart(stage, "plan", "toggle").click();
    await expect(row(stage, "design")).toBeVisible();
});

test("the design bar starts where its day's scale cell does", async ({
    page,
}) => {
    const stage = await openExample(page, "getting-started");
    const cell = stage.locator(
        '[data-gantt-part="scale-cell"][data-unit="day"][data-date="2026-12-01"]',
    );
    const a = await cell.boundingBox();
    const b = await bar(stage, "design").boundingBox();
    expect(Math.abs((a?.x ?? 0) - (b?.x ?? 0))).toBeLessThanOrEqual(1);
});
