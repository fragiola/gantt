import { expect, test } from "@playwright/test";
import {
    bar,
    cell,
    focused,
    openFixture,
    row,
    rowIds,
    settled,
    timelineCell,
} from "./helpers";

// The treegrid's keys (D12) and every feature's (D15, D16, D22, D23, D17) on the interaction
// fixture: one tab stop and roving focus, expand and collapse, a keyboard drag, a keyboard link,
// a keyboard reorder, the selection keys and the zoom.

test("one tab stop; the arrows, Home, End and the page keys move the focus", async ({
    page,
}) => {
    await openFixture(page, "interaction");
    await page.keyboard.press("Tab");
    expect(await focused(page)).toEqual({ part: "cell", taskId: "plan" });
    await page.keyboard.press("ArrowDown");
    await expect
        .poll(() => focused(page))
        .toEqual({ part: "cell", taskId: "design" });
    await page.keyboard.press("End");
    await expect
        .poll(() => focused(page))
        .toEqual({ part: "timeline-cell", taskId: "design" });
    await page.keyboard.press("Home");
    await page.keyboard.press("Control+End");
    await expect
        .poll(() => focused(page))
        .toEqual({ part: "cell", taskId: "docs" });
    await page.keyboard.press("Control+Home");
    await expect
        .poll(() => focused(page))
        .toEqual({ part: "cell", taskId: "plan" });
    await expect(page.locator('[tabindex="0"]')).toHaveCount(1);
});

test("Left collapses a summary and Right expands it", async ({ page }) => {
    await openFixture(page, "interaction");
    await cell(page, "plan").focus();
    await page.keyboard.press("ArrowLeft");
    await expect(row(page, "plan")).toHaveAttribute("aria-expanded", "false");
    await expect(row(page, "design")).toHaveCount(0);
    await page.keyboard.press("ArrowRight");
    await expect(row(page, "plan")).toHaveAttribute("aria-expanded", "true");
    await expect(row(page, "design")).toBeVisible();
});

test("Space grabs a bar, the arrows move and resize it, Enter drops it, Escape cancels", async ({
    page,
}) => {
    await openFixture(page, "interaction");
    const before = await bar(page, "docs").boundingBox();
    await timelineCell(page, "docs").focus();
    await page.keyboard.press("Space");
    await expect(bar(page, "docs")).toHaveAttribute("data-grabbed", "");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("announce")).toContainText("move docs");
    await page.keyboard.press("Enter");
    await expect(bar(page, "docs")).not.toHaveAttribute("data-grabbed", "");
    const moved = await bar(page, "docs").boundingBox();
    expect(Math.round((moved?.x ?? 0) - (before?.x ?? 0))).toBe(80);
    // Shift+Right resizes the end; Escape puts it back
    await page.keyboard.press("Space");
    await page.keyboard.press("Shift+ArrowRight");
    await page.keyboard.press("Escape");
    await settled(page);
    expect((await bar(page, "docs").boundingBox())?.width).toBe(moved?.width);
});

test("Enter on a focused timeline cell starts a link; the arrows pick the target; Enter creates it", async ({
    page,
}) => {
    await openFixture(page, "interaction");
    const links = page.locator('[data-gantt-part="link"]');
    await expect(links).toHaveCount(3);
    await timelineCell(page, "launch").focus();
    await page.keyboard.press("Enter");
    // a path from the task's finish (a point until the target is picked)
    await expect(page.locator('[data-gantt-part="link-preview"]')).toHaveCount(
        1,
    );
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(links).toHaveCount(4);
    await expect(page.locator('[data-gantt-part="link-preview"]')).toHaveCount(
        0,
    );
});

test("Alt+arrows reorder, indent and outdent a row", async ({ page }) => {
    await openFixture(page, "interaction");
    await cell(page, "test").focus();
    await page.keyboard.press("Alt+ArrowUp");
    await expect
        .poll(() => rowIds(page))
        .toEqual(["plan", "design", "test", "build", "launch", "docs"]);
    await cell(page, "docs").focus();
    await page.keyboard.press("Alt+ArrowUp");
    await page.keyboard.press("Alt+ArrowUp");
    await expect
        .poll(() => rowIds(page))
        .toEqual(["docs", "plan", "design", "test", "build", "launch"]);
    await expect(row(page, "docs")).toHaveAttribute("aria-level", "1");
});

test("Space toggles the selection and Shift+arrows extend it", async ({
    page,
}) => {
    await openFixture(page, "interaction");
    await cell(page, "design").focus();
    await page.keyboard.press("Space");
    await expect(row(page, "design")).toHaveAttribute("data-selected", "");
    await page.keyboard.press("Shift+ArrowDown");
    await page.keyboard.press("Shift+ArrowDown");
    await expect(row(page, "build")).toHaveAttribute("data-selected", "");
    await expect(row(page, "test")).toHaveAttribute("data-selected", "");
    await page.keyboard.press("Space");
    await expect(row(page, "test")).not.toHaveAttribute("data-selected", "");
});

test("Ctrl+wheel zooms the scale anchored at the pointer", async ({ page }) => {
    await openFixture(page, "interaction");
    const cellWidth = () =>
        page
            .locator('[data-gantt-part="scale-row"]')
            .last()
            .locator('[data-gantt-part="scale-cell"]')
            .first()
            .evaluate((el) => el.getBoundingClientRect().width);
    const before = await cellWidth();
    const target = await bar(page, "build").boundingBox();
    await page.mouse.move((target?.x ?? 0) + 2, (target?.y ?? 0) + 2);
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, -200);
    await page.keyboard.up("Control");
    await expect.poll(cellWidth).not.toBe(before);
    // the date under the pointer stays under it: the bar's start moved less than a cell
    const after = await bar(page, "build").boundingBox();
    expect(Math.abs((after?.x ?? 0) - (target?.x ?? 0))).toBeLessThan(
        Math.max(before, await cellWidth()),
    );
});
