import { expect, test } from "@playwright/test";
import { bar, drag, openExample, pointIn, taskPart } from "../helpers";

// The undo recipe: a drag is one step; Undo puts it back, Redo does it again, by button and with
// Ctrl+Z and Ctrl+Shift+Z.

test("undoes and redoes a drag, by button and by keyboard", async ({
    page,
}) => {
    const stage = await openExample(page, "undo");
    const dates = taskPart(stage, "build", "cell").nth(1);
    const undo = stage.getByRole("button", { name: "Undo" });
    const redo = stage.getByRole("button", { name: "Redo" });
    await expect(undo).toBeDisabled();
    const from = await pointIn(bar(stage, "build"), 0.4);
    await drag(page, from, { x: from.x + 82, y: from.y });
    await expect(dates).toHaveText("Dec 9 – Dec 13");
    await expect(stage.getByRole("status")).toHaveText("Last step: task.move");
    await undo.click();
    await expect(dates).toHaveText("Dec 7 – Dec 11");
    await redo.click();
    await expect(dates).toHaveText("Dec 9 – Dec 13");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(dates).toHaveText("Dec 7 – Dec 11");
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect(dates).toHaveText("Dec 9 – Dec 13");
});
