import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openFixture } from "./helpers";

// The treegrid (D12): axe finds no violation on the bare fixture (no feature), the interaction
// fixture (every feature's parts), right to left, and the stress fixture (10k tasks, scrolled).

const violations = async (page: import("@playwright/test").Page) => {
    const results = await new AxeBuilder({ page })
        .include('[data-gantt-part="root"]')
        .analyze();
    return results.violations.map(
        (violation) =>
            `${violation.id}: ${violation.nodes
                .slice(0, 3)
                .map((node) => node.target.join(" "))
                .join(", ")}`,
    );
};

for (const [fixture, query] of [
    ["bare", {}],
    ["interaction", {}],
    ["interaction", { dir: "rtl" }],
    ["stress", {}],
] as const) {
    test(`${fixture}${"dir" in query ? " (rtl)" : ""}: axe finds no violation`, async ({
        page,
    }) => {
        await openFixture(page, fixture, query);
        expect(await violations(page)).toEqual([]);
    });
}

test("the treegrid's ARIA: counts, levels, positions and the expanded summary", async ({
    page,
}) => {
    await openFixture(page, "bare");
    const grid = page.getByRole("treegrid", { name: "Project plan" });
    // six tasks and two scale rows; one list column and the timeline
    await expect(grid).toHaveAttribute("aria-rowcount", "8");
    await expect(grid).toHaveAttribute("aria-colcount", "2");
    const plan = page.locator('[data-gantt-part="row"][data-task-id="plan"]');
    await expect(plan).toHaveAttribute("aria-level", "1");
    await expect(plan).toHaveAttribute("aria-expanded", "true");
    await expect(plan).toHaveAttribute("aria-rowindex", "3");
    const build = page.locator('[data-gantt-part="row"][data-task-id="build"]');
    await expect(build).toHaveAttribute("aria-level", "2");
    await expect(build).toHaveAttribute("aria-posinset", "2");
    await expect(build).toHaveAttribute("aria-setsize", "3");
    await expect(page.locator('[tabindex="0"]')).toHaveCount(1);
});
