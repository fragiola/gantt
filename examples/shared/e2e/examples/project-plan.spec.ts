import { expect, type Locator, test } from "@playwright/test";
import {
    focused,
    openExample,
    row,
    rowIds,
    settled,
    taskPart,
    treegrid,
} from "../helpers";

// The treegrid's keyboard (D12, APG treegrid): one tab stop and roving focus across the list's
// three cells and the timeline cell; Up/Down rows, Right/Left cells (and, on a summary's first
// cell, expand and collapse), Home/End a row's ends, Ctrl+Home/End the first and last row. And no
// drift: a row's list cells and its timeline cell share one top, with or without a scrollbar.

test("has four columns, and one tab stop", async ({ page }) => {
    const stage = await openExample(page, "project-plan");
    await expect(treegrid(stage)).toHaveAttribute("aria-colcount", "4");
    await expect(stage.locator('[tabindex="0"]')).toHaveCount(1);
    const cells = row(stage, "interviews").locator('[role="gridcell"]');
    await expect(cells).toHaveCount(4);
    await expect(cells.nth(1)).toHaveText("Dec 1");
    await expect(cells.nth(2)).toHaveText("7 days");
});

test("walks the cells and the rows with the arrow keys, Home and End", async ({
    page,
}) => {
    const stage = await openExample(page, "project-plan");
    await stage.locator('[tabindex="0"]').focus();
    await expect
        .poll(() => focused(page))
        .toMatchObject({
            taskId: "discovery",
            column: "1",
        });
    await page.keyboard.press("ArrowDown");
    await expect
        .poll(() => focused(page))
        .toMatchObject({
            taskId: "interviews",
            column: "1",
        });
    await page.keyboard.press("ArrowRight");
    await expect
        .poll(() => focused(page))
        .toMatchObject({
            taskId: "interviews",
            column: "2",
        });
    await page.keyboard.press("End");
    await expect
        .poll(() => focused(page))
        .toMatchObject({
            part: "timeline-cell",
            taskId: "interviews",
            column: "4",
        });
    await page.keyboard.press("Home");
    await expect
        .poll(() => focused(page))
        .toMatchObject({
            taskId: "interviews",
            column: "1",
        });
    await page.keyboard.press("Control+End");
    await expect.poll(() => focused(page)).toMatchObject({ taskId: "ship" });
    await page.keyboard.press("Control+Home");
    await expect
        .poll(() => focused(page))
        .toMatchObject({ taskId: "discovery" });
});

test("collapses and expands a summary with Left and Right", async ({
    page,
}) => {
    const stage = await openExample(page, "project-plan");
    await taskPart(stage, "discovery", "cell").first().focus();
    await page.keyboard.press("ArrowLeft");
    await expect(row(stage, "discovery")).toHaveAttribute(
        "aria-expanded",
        "false",
    );
    await expect(row(stage, "interviews")).toHaveCount(0);
    await page.keyboard.press("ArrowRight");
    await expect(row(stage, "discovery")).toHaveAttribute(
        "aria-expanded",
        "true",
    );
    // Left on a child goes to its parent
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowLeft");
    await expect
        .poll(() => focused(page))
        .toMatchObject({ taskId: "discovery" });
});

/** The tops of a row's first list cell and its timeline cell. */
async function tops(scope: Locator, taskId: string): Promise<[number, number]> {
    const cell = await taskPart(scope, taskId, "cell").first().boundingBox();
    const time = await taskPart(scope, taskId, "timeline-cell").boundingBox();
    return [cell?.y ?? -1, time?.y ?? -2];
}

test("no drift between the list and the chart when a scrollbar appears", async ({
    page,
}) => {
    const stage = await openExample(page, "project-plan");
    const root = stage.locator('[data-gantt-part="root"]');
    const summaries = ["discovery", "design-phase", "engineering", "release"];
    for (const id of summaries) await taskPart(stage, id, "toggle").click();
    expect(await rowIds(stage)).toEqual(summaries);
    const without = await root.evaluate(
        (el) => el.scrollHeight > el.clientHeight,
    );
    for (const id of summaries) await taskPart(stage, id, "toggle").click();
    await settled(page);
    const scrolls = await root.evaluate(
        (el) => el.scrollHeight > el.clientHeight,
    );
    expect(without).toBe(false);
    expect(scrolls).toBe(true);
    for (const id of ["interviews", "wireframes", "api", "qa"]) {
        const [a, b] = await tops(stage, id);
        expect(Math.abs(a - b), id).toBeLessThanOrEqual(1);
    }
});
