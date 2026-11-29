import { expect, test } from "@playwright/test";
import { bar, openExample, row, taskPart } from "../helpers";

// selection(): a click selects, Ctrl+click adds, Shift+click selects the rows between; on a
// focused list cell Space toggles and Shift+Down extends. The status reads the model.

test("selects by pointer: click, Ctrl+click, Shift+click", async ({ page }) => {
    const stage = await openExample(page, "selection");
    const status = stage.getByRole("status");
    await expect(status).toHaveText("Nothing selected");
    await bar(stage, "design").click();
    await expect(status).toHaveText("Selected: Design");
    await expect(row(stage, "design")).toHaveAttribute("data-selected", "");
    await taskPart(stage, "test", "cell").click({ modifiers: ["Shift"] });
    await expect(status).toHaveText(
        "Selected: Design, Content, Delivery, Build, Test",
    );
    await expect(row(stage, "deliver")).toHaveAttribute("data-selected", "");
    await bar(stage, "build").click({ modifiers: ["ControlOrMeta"] });
    await expect(row(stage, "build")).not.toHaveAttribute("data-selected", "");
    await expect(row(stage, "test")).toHaveAttribute("data-selected", "");
});

test("selects by keyboard: Space toggles, Shift+Down extends", async ({
    page,
}) => {
    const stage = await openExample(page, "selection");
    const status = stage.getByRole("status");
    await taskPart(stage, "design", "cell").focus();
    await page.keyboard.press("Space");
    await expect(status).toHaveText("Selected: Design");
    await page.keyboard.press("Shift+ArrowDown");
    await expect(status).toHaveText("Selected: Design, Content");
    await page.keyboard.press("Space");
    await expect(status).toHaveText("Selected: Design");
    await expect(row(stage, "content")).not.toHaveAttribute(
        "data-selected",
        "",
    );
});
