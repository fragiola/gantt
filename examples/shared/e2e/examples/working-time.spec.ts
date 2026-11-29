import { expect, test } from "@playwright/test";
import { bar, drag, openExample, pointIn, taskPart } from "../helpers";

// workingTime(): weekends and the holidays are non-working scale cells; a moved task keeps its
// working days, so its end skips the weekend.

const day = (scope: Parameters<typeof bar>[0], date: string) =>
    scope.locator(
        `[data-gantt-part="scale-cell"][data-unit="day"][data-date="${date}"]`,
    );

test("marks the weekends and the holidays non-working", async ({ page }) => {
    const stage = await openExample(page, "working-time");
    for (const date of [
        "2026-12-19",
        "2026-12-20",
        "2026-12-24",
        "2026-12-25",
    ]) {
        await expect(day(stage, date), date).toHaveAttribute(
            "data-non-working",
            "",
        );
    }
    await expect(day(stage, "2026-12-21")).not.toHaveAttribute(
        "data-non-working",
        "",
    );
});

test("a task moved a day keeps its working days over the weekend", async ({
    page,
}) => {
    const stage = await openExample(page, "working-time");
    const dates = taskPart(stage, "survey", "cell").nth(1);
    await expect(dates).toHaveText("Dec 14 – Dec 16 · 3 days");
    const from = await pointIn(bar(stage, "survey"));
    // Monday → Thursday: three working days end on the next Monday
    await drag(page, from, { x: from.x + 3 * 36 + 2, y: from.y });
    await expect(dates).toHaveText("Dec 17 – Dec 21 · 3 days");
});
