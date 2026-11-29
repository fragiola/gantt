import { expect, type Locator, type Page } from "@playwright/test";

// What the playground specs share. Like the examples' specs, they reach the chart only through
// `data-gantt-part`, `data-task-id`, `data-link-id`, roles, accessible names and test ids.

export const ROOT = '[data-gantt-part="root"]';

/** Opens a fixture page (`bare`, `interaction`, `stress`) with its URL options, once it has mounted. */
export async function openFixture(
    page: Page,
    name: string,
    query: Record<string, string> = {},
) {
    await page.goto(`/fixtures/${name}/?${new URLSearchParams(query)}`);
    await expect(page.locator(ROOT)).toBeVisible();
    // the engine attaches in a layout effect: the tab stop is its first write
    await expect(
        page.locator('[data-gantt-part][tabindex="0"]').first(),
    ).toBeAttached();
}

/** Waits until the page has painted twice: every queued event handled and its render committed. */
export async function settled(page: Page) {
    await page.evaluate(
        () =>
            new Promise<void>((resolve) =>
                requestAnimationFrame(() =>
                    requestAnimationFrame(() => resolve()),
                ),
            ),
    );
}

export const row = (scope: Page | Locator, taskId: string) =>
    scope.locator(`[data-gantt-part="row"][data-task-id="${taskId}"]`);

export const bar = (scope: Page | Locator, taskId: string) =>
    scope.locator(`[data-gantt-part="bar"][data-task-id="${taskId}"]`);

export const cell = (scope: Page | Locator, taskId: string) =>
    row(scope, taskId).locator('[data-gantt-part="cell"]');

export const timelineCell = (scope: Page | Locator, taskId: string) =>
    row(scope, taskId).locator('[data-gantt-part="timeline-cell"]');

export const handle = (
    scope: Page | Locator,
    taskId: string,
    part: string,
    attribute = "",
) => bar(scope, taskId).locator(`[data-gantt-part="${part}"]${attribute}`);

/** The element that has DOM focus: its part and its task. */
export function focused(page: Page) {
    return page.evaluate(() => {
        const element = document.activeElement as HTMLElement | null;
        return {
            part: element?.dataset.ganttPart,
            taskId: element?.closest<HTMLElement>("[data-task-id]")?.dataset
                .taskId,
        };
    });
}

/** The rendered rows' task ids, top to bottom. */
export function rowIds(page: Page) {
    return page.locator('[data-gantt-part="row"]').evaluateAll((all) =>
        all
            .map((el) => ({
                id: el.getAttribute("data-task-id") ?? "",
                at: Number(el.getAttribute("aria-rowindex")),
            }))
            .sort((a, b) => a.at - b.at)
            .map((one) => one.id),
    );
}

/** A point in a locator's box, at fractions of its width and height. */
export async function pointIn(locator: Locator, x = 0.5, y = 0.5) {
    const box = await locator.boundingBox();
    if (!box) throw new Error("no bounding box");
    return { x: box.x + box.width * x, y: box.y + box.height * y };
}

/** A mouse drag between two points, in steps, past the drag threshold. */
export async function drag(
    page: Page,
    from: { x: number; y: number },
    to: { x: number; y: number },
) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 6, from.y, { steps: 3 });
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
}

/** A task's dates in the model, read through the inspector-free route: its bar's state. */
export const DAY = 40;
