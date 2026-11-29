import { expect, type Page, test } from "@playwright/test";
import {
    bar,
    collectErrors,
    drag,
    EXAMPLES,
    focused,
    hostedFrame,
    openHosted,
    pointIn,
    settled,
    treegrid,
} from "./helpers";

// The examples as fragiola.com shows them: in an iframe of a same-origin page (e2e/serve.ts,
// /host.html), talking to it with the site export's messages (contract v1.7, §5.2).

interface Message {
    type: string;
    id?: string;
    height?: number;
}

const messages = (page: Page) =>
    page.evaluate(
        () => (window as unknown as { messages: Message[] }).messages,
    );

test("the embed says ready once, with no resize for a fill layout", async ({
    page,
}) => {
    await openHosted(page, { id: "getting-started", theme: "dark" });
    await expect
        .poll(() => messages(page))
        .toContainEqual({
            type: "fragiola:example:ready",
            id: "getting-started",
        });
    await expect(page.getByTestId("frame")).toHaveCSS("opacity", "1");
    // a resize would be posted after the frame's layout: let it paint, then the page
    await settled(hostedFrame(page));
    await settled(page);
    expect(await messages(page)).toEqual([
        { type: "fragiola:example:ready", id: "getting-started" },
    ]);
});

test("the theme is applied before the first paint, and follows the site's message", async ({
    page,
}) => {
    const frame = await openHosted(page, {
        id: "getting-started",
        theme: "light",
    });
    const body = frame.locator("body");
    const html = frame.locator("html");
    await expect(body).toHaveAttribute("data-example-theme", "light");
    await expect(html).toHaveAttribute("data-theme", "light");
    await expect(html).toHaveCSS("color-scheme", "light");
    const floor = () =>
        treegrid(frame).evaluate((el) => getComputedStyle(el).backgroundColor);
    const before = await floor();

    const send = (theme: string) =>
        page.evaluate((theme) => {
            document
                .querySelector("iframe")
                ?.contentWindow?.postMessage(
                    { type: "fragiola:example:theme", theme },
                    location.origin,
                );
        }, theme);
    await send("dark");
    await expect(body).toHaveAttribute("data-example-theme", "dark");
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "dark");
    await expect.poll(floor).not.toBe(before);

    // an unknown theme is ignored
    await send("nope");
    await settled(hostedFrame(page));
    await expect(body).toHaveAttribute("data-example-theme", "dark");
});

test("a missing or unknown theme falls back to light", async ({ page }) => {
    for (const query of [
        { id: "getting-started" },
        { id: "getting-started", theme: "nope" },
    ]) {
        const frame = await openHosted(page, query);
        await expect(frame.locator("body")).toHaveAttribute(
            "data-example-theme",
            "light",
        );
    }
});

test("an unknown example says so, and is still ready", async ({ page }) => {
    await page.goto("/host.html?id=nope");
    const frame = page.frameLocator('[data-testid="frame"]');
    await expect(frame.getByRole("alert")).toHaveText('Unknown example "nope"');
    await expect
        .poll(() => messages(page))
        .toContainEqual({ type: "fragiola:example:ready", id: "nope" });
});

for (const { slug } of EXAMPLES) {
    test(`${slug} runs in a frame`, async ({ page }) => {
        const errors = collectErrors(page);
        await openHosted(page, { id: slug, theme: "dark" });
        await expect
            .poll(() => messages(page))
            .toContainEqual({ type: "fragiola:example:ready", id: slug });
        expect(errors).toEqual([]);
    });
}

test("the keyboard and a pointer drag work inside the frame", async ({
    page,
}) => {
    const frame = await openHosted(page, { id: "getting-started" });
    // the treegrid's one tab stop is the first row's first cell; Down moves it a row
    await frame.locator('[data-gantt-part="cell"][tabindex="0"]').focus();
    const first = await focused(hostedFrame(page));
    await page.keyboard.press("ArrowDown");
    // the engine moves the focus in its next frame
    await expect
        .poll(async () => (await focused(hostedFrame(page))).taskId)
        .not.toBe(first.taskId);
    expect((await focused(hostedFrame(page))).part).toBe("cell");
    // drag-resize-progress: the build bar dragged two days later
    const hosted = await openHosted(page, { id: "drag-resize-progress" });
    const before = await bar(hosted, "build").boundingBox();
    const from = await pointIn(bar(hosted, "build"), 0.5, 0.5);
    await drag(page, from, { x: from.x + 2 * 40 + 4, y: from.y });
    await expect
        .poll(async () => (await bar(hosted, "build").boundingBox())?.x)
        .toBeGreaterThan((before?.x ?? 0) + 40);
});
