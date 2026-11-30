import { expect, type Page, test } from "@playwright/test";
import { bar, openHosted } from "./helpers";

// Overlay promotion (contract §5.4) in a host that promotes the frame (serve.ts, `promote=1`) and
// in one that says it can and never does (`promote=mute`): a modal dialog opened then closed sends
// `overlay` open, then `overlay` closed once its portal has left the DOM, under every mode.

const overlayMessages = (page: Page) =>
    page.evaluate(() =>
        (
            window as unknown as {
                messages: { type: string; open?: boolean }[];
            }
        ).messages
            .filter((m) => m.type === "fragiola:example:overlay")
            .map((m) => m.open),
    );

for (const promote of ["1", "mute"] as const) {
    test(`promote=${promote}: the task editor's dialog sends overlay open, then closed`, async ({
        page,
    }) => {
        const frame = await openHosted(page, { id: "task-editor", promote });
        await bar(frame, "build").click();
        const dialog = frame.getByRole("dialog", { name: "Edit task" });
        await expect(dialog).toBeVisible();
        await expect.poll(() => overlayMessages(page)).toEqual([true]);
        await dialog.getByRole("button", { name: "Cancel" }).click();
        await expect(dialog).toBeHidden();
        await expect.poll(() => overlayMessages(page)).toEqual([true, false]);
        // a second opening asks again
        await bar(frame, "build").click();
        await expect(dialog).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect
            .poll(() => overlayMessages(page))
            .toEqual([true, false, true, false]);
    });
}
