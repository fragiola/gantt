import { expect, test } from "@playwright/test";
import {
    bar,
    drag,
    openExample,
    pointIn,
    settled,
    taskPart,
    treegrid,
} from "../helpers";

// Read only: every editing command is refused, so neither a drag nor the keyboard moves a bar; the
// switch sets the setting back and the same drag moves it.

test("refuses a drag and a keyboard grab, and the switch lifts it", async ({
    page,
}) => {
    const stage = await openExample(page, "readonly");
    await expect(treegrid(stage)).toHaveAttribute("data-readonly", "");
    const before = await bar(stage, "build").boundingBox();
    const from = await pointIn(bar(stage, "build"));
    await drag(page, from, { x: from.x + 80, y: from.y });
    await settled(page);
    expect((await bar(stage, "build").boundingBox())?.x).toBe(before?.x);
    await taskPart(stage, "build", "timeline-cell").focus();
    await page.keyboard.press("Space");
    await settled(page);
    await expect(bar(stage, "build")).not.toHaveAttribute("data-grabbed", "");

    await stage.getByRole("switch", { name: "Read only" }).click();
    await expect(treegrid(stage)).not.toHaveAttribute("data-readonly", "");
    await drag(page, from, { x: from.x + 80, y: from.y });
    await expect
        .poll(async () => (await bar(stage, "build").boundingBox())?.x)
        .toBeGreaterThan((before?.x ?? 0) + 40);
});
