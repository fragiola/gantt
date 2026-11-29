import { expect, type Locator, test } from "@playwright/test";
import {
    focused,
    openExample,
    pointIn,
    row,
    rowIds,
    scrollChart,
    settled,
    taskPart,
} from "../helpers";

// reorder(): Alt+Up and Alt+Down move a focused row among its siblings, Alt+Right indents it under
// the summary before it, Alt+Left outdents it; a row dragged by its list cell drops where the drop
// indicator shows. And no drift: after an indent, an outdent or a scroll, each row's list cell and
// timeline cell share one top.

async function noDrift(stage: Locator) {
    for (const id of await rowIds(stage)) {
        const a = await taskPart(stage, id, "cell").first().boundingBox();
        const b = await taskPart(stage, id, "timeline-cell").boundingBox();
        expect(Math.abs((a?.y ?? 0) - (b?.y ?? 9)), id).toBeLessThanOrEqual(1);
    }
}

test("moves, indents and outdents a row by keyboard, the list and chart in step", async ({
    page,
}) => {
    const stage = await openExample(page, "reorder-and-indent");
    await taskPart(stage, "reports", "cell").focus();
    await page.keyboard.press("Alt+ArrowUp");
    expect((await rowIds(stage)).slice(-3)).toEqual([
        "reports",
        "billing",
        "polish",
    ]);
    await expect.poll(() => focused(page)).toMatchObject({ taskId: "reports" });
    await page.keyboard.press("Alt+ArrowDown");
    expect((await rowIds(stage)).slice(-3)).toEqual([
        "billing",
        "reports",
        "polish",
    ]);
    // the engine puts the focus back on the moved row in a frame: let it, then go to billing
    await settled(page);
    await taskPart(stage, "billing", "cell").focus();
    await page.keyboard.press("Alt+ArrowRight");
    await expect(row(stage, "billing")).toHaveAttribute("aria-level", "2");
    await noDrift(stage);
    await page.keyboard.press("Alt+ArrowLeft");
    await expect(row(stage, "billing")).toHaveAttribute("aria-level", "1");
    await noDrift(stage);
    await scrollChart(stage, 300, 40);
    await settled(page);
    await noDrift(stage);
});

test("drags a row by its list cell, showing where it lands", async ({
    page,
}) => {
    const stage = await openExample(page, "reorder-and-indent");
    const from = await pointIn(taskPart(stage, "polish", "cell"), 0.6);
    const target = await taskPart(stage, "audit", "cell").boundingBox();
    const to = { x: from.x, y: (target?.y ?? 0) + 3 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, from.y - 10, { steps: 3 });
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await expect(
        stage.locator('[data-gantt-part="drop-indicator"]'),
    ).toHaveAttribute("data-drop-position", "before");
    await page.mouse.up();
    expect((await rowIds(stage)).slice(0, 3)).toEqual([
        "backlog",
        "polish",
        "audit",
    ]);
    await expect(row(stage, "polish")).toHaveAttribute("aria-level", "2");
});
