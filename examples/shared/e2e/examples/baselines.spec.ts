import { expect, test } from "@playwright/test";
import { bar, drag, openExample, pointIn, taskPart } from "../helpers";

// baselines(): each task's baseline is drawn in its timeline cell; a slipped bar leaves it, and
// "Set baseline" snapshots the current dates.

test("a slipped bar leaves its baseline, and Set baseline catches up", async ({
    page,
}) => {
    const stage = await openExample(page, "baselines");
    const baseline = taskPart(stage, "build", "baseline");
    await expect(stage.locator('[data-gantt-part="baseline"]')).toHaveCount(4);
    const x = async (part: typeof baseline) =>
        (await part.boundingBox())?.x ?? 0;
    expect(
        Math.abs((await x(baseline)) - (await x(bar(stage, "build")))),
    ).toBeLessThanOrEqual(1);
    const from = await pointIn(bar(stage, "build"));
    await drag(page, from, { x: from.x + 82, y: from.y });
    await expect
        .poll(async () => (await x(bar(stage, "build"))) - (await x(baseline)))
        .toBeGreaterThan(60);
    await stage.getByRole("button", { name: "Set baseline" }).click();
    await expect
        .poll(async () =>
            Math.abs((await x(bar(stage, "build"))) - (await x(baseline))),
        )
        .toBeLessThanOrEqual(1);
});
