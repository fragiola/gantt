import { expect, type Page, test } from "@playwright/test";
import { bar, openExample, THEMES, treegrid } from "./helpers";

// The example themes (examples/shared/src/themes) are values every framework's examples read, so
// their checks run against each framework's embed, on computed styles (verify by compiling, not
// by reading class names).
//
// The themes change shape, not only colour: the row height density, the bars' block size and
// radius, the links' stroke, the grid lines, the font. That is what shows a reader the package is
// headless: every look is the app's.

type ThemeName = (typeof THEMES)[number]["name"];

/** The shapes of the getting-started example: a row, a bar, a link, a scale cell, the font. */
async function shapes(page: Page) {
    const row = page.locator('[data-gantt-part="row"]').first();
    const task = bar(page, "design");
    const link = page.locator('[data-gantt-part="link"]').first();
    const cell = page.locator('[data-gantt-part="scale-cell"]').last();
    return {
        row: (await row.boundingBox())?.height,
        bar: (await task.boundingBox())?.height,
        radius: await task.evaluate(
            (el) => getComputedStyle(el).borderTopLeftRadius,
        ),
        stroke: await link.evaluate((el) => getComputedStyle(el).strokeWidth),
        line: await cell.evaluate(
            (el) => getComputedStyle(el).borderInlineEndStyle,
        ),
        font: await treegrid(page).evaluate(
            (el) => getComputedStyle(el).fontFamily,
        ),
    };
}

async function look(page: Page, theme: ThemeName) {
    await openExample(page, "getting-started", { theme });
    return shapes(page);
}

for (const theme of THEMES) {
    test(`${theme.name} loads, and its scheme reaches the page`, async ({
        page,
    }) => {
        await openExample(page, "getting-started", { theme: theme.name });
        await expect(page.locator("html")).toHaveAttribute(
            "data-theme",
            theme.scheme,
        );
        expect(
            await treegrid(page).evaluate(
                (el) => getComputedStyle(el).colorScheme,
            ),
        ).toBe(theme.scheme);
    });
}

test("light and dark paint different charts with the same shapes", async ({
    page,
}) => {
    const paint = async (theme: "light" | "dark") => {
        await openExample(page, "getting-started", { theme });
        return {
            color: await bar(page, "design").evaluate(
                (el) => getComputedStyle(el).backgroundColor,
            ),
            shapes: await shapes(page),
        };
    };
    const light = await paint("light");
    const dark = await paint("dark");
    expect(light.color).not.toBe(dark.color);
    expect(dark.shapes).toEqual(light.shapes);
});

test("ide: dense rows, short square bars, hairline links", async ({ page }) => {
    const s = await look(page, "ide");
    expect(s.row).toBe(26);
    expect(s.radius).toBe("2px");
    expect(s.stroke).toBe("1px");
});

test("paper: tall rows, round bars, dotted lines, a serif face", async ({
    page,
}) => {
    const s = await look(page, "paper");
    expect(s.row).toBe(48);
    expect(Number.parseFloat(s.radius)).toBeGreaterThan(8);
    expect(s.line).toBe("dotted");
    expect(s.font).toMatch(/serif|Georgia|Palatino/i);
});

test("terminal: monospace, square bars, dashed lines", async ({ page }) => {
    const s = await look(page, "terminal");
    expect(s.radius).toBe("0px");
    expect(s.line).toBe("dashed");
    expect(s.font).toMatch(/mono|Menlo|Consolas/i);
});

test("ide, paper and terminal differ from light in shape, not only colour", async ({
    page,
}) => {
    const light = await look(page, "light");
    expect(light.row).toBe(36);
    expect(light.line).toBe("solid");
    for (const theme of ["ide", "paper", "terminal"] as const) {
        const s = await look(page, theme);
        expect(s.row, theme).not.toBe(light.row);
        expect(s.bar, theme).not.toBe(light.bar);
        expect(s.radius, theme).not.toBe(light.radius);
        expect(s.font, theme).not.toBe(light.font);
    }
});
