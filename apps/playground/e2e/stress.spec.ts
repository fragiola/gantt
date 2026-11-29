import { expect, test } from "@playwright/test";
import { bar, drag, openFixture, pointIn, ROOT, settled } from "./helpers";

// The stress fixture (every feature, 10k tasks under 100 summaries, 10k links) is the DOM-count
// referee: whatever the scroll, the DOM holds the window's rows (viewport plus the overscan, and
// a pinned focused row), its scale cells and its links; and a drag frame writes only the dragged
// bar, its links and its summary.

const counts = (page: import("@playwright/test").Page) =>
    page.locator(ROOT).evaluate((root) => ({
        rows: root.querySelectorAll('[data-gantt-part="row"]').length,
        links: root.querySelectorAll('[data-gantt-part="link"]').length,
        cells: root.querySelectorAll('[data-gantt-part="scale-cell"]').length,
        elements: root.querySelectorAll("*").length,
        height: root.clientHeight,
        width: root.clientWidth,
    }));

test("the DOM stays bounded by the viewport plus the overscan under scroll", async ({
    page,
}) => {
    await openFixture(page, "stress");
    // a viewport's height, never the content's (a chart that grows with its rows virtualises nothing)
    expect((await counts(page)).height).toBeLessThan(1000);
    for (const [inline, block] of [
        [0, 0],
        [2000, 28 * 3000],
        [6000, 28 * 9000],
        [800, 28 * 10050],
        [0, 0],
    ] as const) {
        await page.locator(ROOT).evaluate(
            (root, [x, y]) => {
                root.scrollLeft = x as number;
                root.scrollTop = y as number;
            },
            [inline, block],
        );
        await settled(page);
        const c = await counts(page);
        // the visible rows of 28 px, four of overscan on each side, a pinned focused row
        const bound = Math.ceil(c.height / 28) + 8 + 1;
        expect(c.rows).toBeLessThanOrEqual(bound);
        expect(c.links).toBeLessThanOrEqual(bound * 2);
        // the axis' cells of 24 px in the viewport and 200 px of overscan each side, per row
        expect(c.cells).toBeLessThanOrEqual(
            2 * (Math.ceil((c.width + 400) / 24) + 2),
        );
        expect(c.elements).toBeLessThan(bound * 20 + c.cells + c.links + 50);
    }
});

test("a drag frame writes only the dragged bar, its links and its summary", async ({
    page,
}) => {
    await openFixture(page, "stress");
    const target = bar(page, "t3");
    await expect(target).toBeVisible();
    const from = await pointIn(target);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 8, from.y, { steps: 2 });
    await expect(target).toHaveAttribute("data-dragging", "");
    // the mutated elements of a few drag frames, by part
    await page.evaluate(() => {
        const seen = new Set<string>();
        const observer = new MutationObserver((records) => {
            for (const record of records) {
                const el = record.target as Element;
                const part =
                    el
                        .closest?.("[data-gantt-part]")
                        ?.getAttribute("data-gantt-part") ?? "?";
                const id =
                    el
                        .closest?.("[data-task-id],[data-link-id]")
                        ?.getAttribute(
                            el.closest("[data-link-id]")
                                ? "data-link-id"
                                : "data-task-id",
                        ) ?? "";
                seen.add(`${part}:${id}`);
            }
        });
        observer.observe(
            document.querySelector('[data-gantt-part="root"]') as Element,
            {
                subtree: true,
                attributes: true,
                childList: true,
            },
        );
        (window as unknown as { seen: Set<string> }).seen = seen;
    });
    for (let i = 1; i <= 4; i++) {
        await page.mouse.move(from.x + 8 + i * 24, from.y);
        await settled(page);
    }
    const seen = await page.evaluate(() => [
        ...(window as unknown as { seen: Set<string> }).seen,
    ]);
    await page.mouse.up();
    const allowed = new Set([
        "bar:t3",
        "progress:t3",
        "bar:s0",
        "progress:s0",
        "link:l3",
        "link:l4",
        "link:l0",
        "links:",
        "rows:",
        "drag-preview:t3",
    ]);
    expect(seen.filter((one) => !allowed.has(one))).toEqual([]);
    await drag(page, from, from);
});
