import { expect, test } from "@playwright/test";
import {
    openExample,
    ROOT,
    row,
    scrollChart,
    settled,
    taskPart,
} from "../helpers";

// A large project (10 000 tasks, 10 000 links): the DOM stays the viewport's size whatever the
// scroll, the list and the chart never drift on a scroll, and collapsing a phase while scrolled
// keeps the scroll position (a height change).

test("renders only the window's rows, cells and links", async ({ page }) => {
    const stage = await openExample(page, "large-project");
    await expect(stage.getByRole("status")).toHaveText(
        "10,000 tasks, 10,000 links, 10,000 rows shown",
    );
    for (const [x, y] of [
        [0, 0],
        [4000, 36 * 5000],
        [9000, 36 * 9980],
    ] as const) {
        await scrollChart(stage, x, y);
        await settled(page);
        const counts = await stage.locator(ROOT).evaluate((root) => ({
            rows: root.querySelectorAll('[data-gantt-part="row"]').length,
            links: root.querySelectorAll('[data-gantt-part="link"]').length,
            all: root.querySelectorAll("*").length,
        }));
        expect(counts.rows).toBeGreaterThan(5);
        expect(counts.rows).toBeLessThan(40);
        expect(counts.links).toBeLessThan(80);
        expect(counts.all).toBeLessThan(1500);
    }
});

test("no drift between the list and the chart on a scroll", async ({
    page,
}) => {
    const stage = await openExample(page, "large-project");
    await scrollChart(stage, 2500, 36 * 1234);
    await settled(page);
    const ids = await stage
        .locator('[data-gantt-part="row"]')
        .evaluateAll((rows) =>
            rows.slice(0, 8).map((r) => r.getAttribute("data-task-id") ?? ""),
        );
    for (const id of ids) {
        const a = await taskPart(stage, id, "cell").boundingBox();
        const b = await taskPart(stage, id, "timeline-cell").boundingBox();
        expect(Math.abs((a?.y ?? 0) - (b?.y ?? 9)), id).toBeLessThanOrEqual(1);
    }
});

test("keeps the scroll position when a phase collapses", async ({ page }) => {
    const stage = await openExample(page, "large-project");
    // phase 51 is row 5000: scroll it to the top
    await scrollChart(stage, 0, 36 * 5000);
    await settled(page);
    await expect(row(stage, "phase-50")).toBeVisible();
    const root = stage.locator(ROOT);
    const before = await root.evaluate((el) => el.scrollTop);
    await taskPart(stage, "phase-50", "toggle").click();
    await expect(row(stage, "phase-50")).toHaveAttribute(
        "aria-expanded",
        "false",
    );
    await settled(page);
    expect(await root.evaluate((el) => el.scrollTop)).toBe(before);
    await expect(row(stage, "phase-50")).toBeVisible();
    await expect(row(stage, "phase-51")).toBeVisible();
});
