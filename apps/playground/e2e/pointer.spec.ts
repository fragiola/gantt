import { expect, test } from "@playwright/test";
import {
    bar,
    cell,
    DAY,
    drag,
    handle,
    openFixture,
    pointIn,
    row,
    rowIds,
} from "./helpers";

// The pointer gestures (D14–D16, D22) on the interaction fixture: each one previews while it
// moves (the bar, its summary and its links follow) and commits one command on release.

test("a bar moves by whole days, its summary following", async ({ page }) => {
    await openFixture(page, "interaction");
    const before = await bar(page, "test").boundingBox();
    const from = await pointIn(bar(page, "test"));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 6, from.y, { steps: 2 });
    await page.mouse.move(from.x + 2 * DAY, from.y, { steps: 6 });
    await expect(bar(page, "test")).toHaveAttribute("data-dragging", "");
    await expect(
        page.locator('[data-gantt-part="drag-preview"]'),
    ).toBeVisible();
    await page.mouse.up();
    await expect(bar(page, "test")).not.toHaveAttribute("data-dragging", "");
    const after = await bar(page, "test").boundingBox();
    expect(Math.round((after?.x ?? 0) - (before?.x ?? 0))).toBe(2 * DAY);
    // the summary spans its children: it grew by the same two days
    const plan = await bar(page, "plan").boundingBox();
    expect(Math.round((plan?.x ?? 0) + (plan?.width ?? 0))).toBe(
        Math.round((after?.x ?? 0) + (after?.width ?? 0)),
    );
});

test("a resize handle moves one edge; the progress handle sets the progress", async ({
    page,
}) => {
    await openFixture(page, "interaction");
    const before = await bar(page, "docs").boundingBox();
    const end = await pointIn(
        handle(page, "docs", "resize-handle", '[data-edge="end"]'),
    );
    await drag(page, end, { x: end.x + DAY, y: end.y });
    await expect
        .poll(async () =>
            Math.round((await bar(page, "docs").boundingBox())?.width ?? 0),
        )
        .toBe(Math.round((before?.width ?? 0) + DAY));
    const progress = await pointIn(handle(page, "docs", "progress-handle"));
    const box = await bar(page, "docs").boundingBox();
    await drag(page, progress, {
        x: (box?.x ?? 0) + (box?.width ?? 0) * 0.25,
        y: progress.y,
    });
    await expect
        .poll(async () =>
            Math.round(
                (((
                    await bar(page, "docs")
                        .locator('[data-gantt-part="progress"]')
                        .boundingBox()
                )?.width ?? 0) /
                    (box?.width ?? 1)) *
                    4,
            ),
        )
        .toBe(1);
});

test("a link drawn from a handle to another bar", async ({ page }) => {
    await openFixture(page, "interaction");
    const links = page.locator('[data-gantt-part="link"]');
    await expect(links).toHaveCount(3);
    await drag(
        page,
        await pointIn(
            handle(page, "docs", "link-handle", '[data-end="finish"]'),
        ),
        await pointIn(bar(page, "launch")),
    );
    await expect(links).toHaveCount(4);
});

test("a row dragged by its cell lands before another, with a drop indicator", async ({
    page,
}) => {
    await openFixture(page, "interaction");
    const from = await pointIn(cell(page, "docs"));
    const to = await pointIn(cell(page, "plan"), 0.5, 0.15);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, from.y - 6, { steps: 2 });
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await expect(
        page.locator('[data-gantt-part="drop-indicator"]'),
    ).toHaveAttribute("data-drop-position", "before");
    await page.mouse.up();
    await expect
        .poll(() => rowIds(page))
        .toEqual(["docs", "plan", "design", "build", "test", "launch"]);
});

test("a click selects a task, Ctrl+click adds one, Shift+click a range", async ({
    page,
}) => {
    await openFixture(page, "interaction");
    await bar(page, "design").click();
    await expect(row(page, "design")).toHaveAttribute("data-selected", "");
    await bar(page, "test").click({ modifiers: ["Shift"] });
    await expect(row(page, "build")).toHaveAttribute("data-selected", "");
    await bar(page, "docs").click({ modifiers: ["ControlOrMeta"] });
    await expect(row(page, "docs")).toHaveAttribute("data-selected", "");
    await expect(row(page, "test")).toHaveAttribute("data-selected", "");
});

test("right to left: time runs from the right, a drag follows the pointer", async ({
    page,
}) => {
    await openFixture(page, "interaction", { dir: "rtl" });
    const design = await bar(page, "design").boundingBox();
    const build = await bar(page, "build").boundingBox();
    // build starts after design: further to the left
    expect((build?.x ?? 0) + (build?.width ?? 0)).toBeLessThanOrEqual(
        (design?.x ?? 0) + 1,
    );
    const from = await pointIn(bar(page, "docs"));
    const before = await bar(page, "docs").boundingBox();
    await drag(page, from, { x: from.x - DAY, y: from.y });
    await expect
        .poll(async () =>
            Math.round((await bar(page, "docs").boundingBox())?.x ?? 0),
        )
        .toBe(Math.round((before?.x ?? 0) - DAY));
});
