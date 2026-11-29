import { expect, test } from "@playwright/test";
import { bar, openExample } from "../helpers";

// The inclusive-end recipe: the Finish column shows a task's last day (its exclusive end less a
// day) and writes back the day after.

test("shows and takes the last day", async ({ page }) => {
    const stage = await openExample(page, "inclusive-end");
    const finish = stage.getByLabel("Design finish");
    await expect(finish).toHaveValue("2026-12-03");
    const before = (await bar(stage, "design").boundingBox())?.width ?? 0;
    expect(before).toBeCloseTo(3 * 40, -1);
    await finish.fill("2026-12-05");
    await expect
        .poll(
            async () => (await bar(stage, "design").boundingBox())?.width ?? 0,
        )
        .toBeGreaterThan(4.5 * 40);
    await expect(finish).toHaveValue("2026-12-05");
});
