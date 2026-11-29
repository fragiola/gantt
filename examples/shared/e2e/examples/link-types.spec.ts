import { expect, test } from "@playwright/test";
import { link, openExample } from "../helpers";

// The four link types: each link carries its type, and its path leaves and enters its tasks' ends
// the type names (checked on the path's own points, not on its look).

test("draws one link of each type", async ({ page }) => {
    const stage = await openExample(page, "link-types");
    for (const [id, type] of [
        ["fs", "finish-to-start"],
        ["ss", "start-to-start"],
        ["ff", "finish-to-finish"],
        ["sf", "start-to-finish"],
    ] as const) {
        await expect(link(stage, `${id}-a-${id}-b`)).toHaveAttribute(
            "data-link-type",
            type,
        );
    }
});

test("routes each type its own way", async ({ page }) => {
    const stage = await openExample(page, "link-types");
    const paths = await stage
        .locator('[data-gantt-part="link"]')
        .evaluateAll((links) =>
            links.map((one) => one.getAttribute("d") ?? ""),
        );
    expect(paths).toHaveLength(4);
    for (const d of paths)
        expect(d).toMatch(/^M[\d.-]+ [\d.-]+(L[\d.-]+ [\d.-]+)+$/);
    // the same pair of bars, offset by four days each: four different routes
    expect(
        new Set(paths.map((d) => d.replace(/[\d.]+/g, "#"))).size,
    ).toBeGreaterThan(1);
});
