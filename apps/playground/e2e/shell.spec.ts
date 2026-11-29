import { expect, type Locator, type Page, test } from "@playwright/test";

// The shell around the examples of examples/react: sidebar, theme, stage, source panel. The
// examples' own behaviour is covered by the shared e2e; this checks they render here.

const sidebar = (page: Page) =>
    page.getByRole("navigation", { name: "Playground" });

const colorOf = (locator: Locator) =>
    locator.evaluate((el) => getComputedStyle(el).backgroundColor);

const ROOT = '[data-gantt-part="root"]';

async function openEntry(page: Page, query: string) {
    await page.goto(`/?${query}`);
    const root = page.getByTestId("stage").locator(ROOT).first();
    await expect(root).toBeVisible();
    return root;
}

test("lists the examples, the scenarios and the fixtures, and opens an example", async ({
    page,
}) => {
    await page.goto("/");
    const nav = sidebar(page);
    await expect(nav.getByRole("heading", { name: "Examples" })).toBeVisible();
    await expect(nav.getByRole("heading", { name: "Scenarios" })).toBeVisible();
    await expect(nav.getByRole("heading", { name: "Fixtures" })).toBeVisible();
    await expect(
        nav.getByRole("link", { name: "Stress fixture" }),
    ).toHaveAttribute("href", "/fixtures/stress/");
    await nav
        .getByRole("link", { name: "Getting started", exact: true })
        .click();
    await expect(page).toHaveURL(/\?example=getting-started$/);
    await expect(page.getByTestId("stage").getByRole("treegrid")).toBeVisible();
    await expect(page).toHaveTitle("Getting started · Gantt playground");
});

test("every example and every scenario renders in the stage", async ({
    page,
}) => {
    test.slow();
    await page.goto("/");
    const hrefs = await sidebar(page)
        .getByRole("link")
        .evaluateAll((all) =>
            all
                .map((a) => a.getAttribute("href") ?? "")
                .filter(
                    (href) =>
                        href.includes("example=") || href.includes("scenario="),
                ),
        );
    expect(hrefs.length).toBe(23 + 4);
    for (const href of hrefs) {
        await page.goto(href);
        await expect(
            page.getByTestId("stage").locator(ROOT).first(),
        ).toBeVisible();
    }
});

test("switches the example theme live", async ({ page }) => {
    const root = await openEntry(page, "example=getting-started");
    const body = page.locator("body");
    await expect(body).toHaveAttribute("data-example-theme", "light");
    const bar = root.locator('[data-gantt-part="bar"][data-task-id="design"]');
    const light = await colorOf(bar);
    await page.getByRole("button", { name: "Dark" }).click();
    await expect(body).toHaveAttribute("data-example-theme", "dark");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect.poll(() => colorOf(bar)).not.toBe(light);
    await expect(page).toHaveURL(/theme=dark/);
});

test("shows the example's files in the source panel", async ({ page }) => {
    await openEntry(page, "example=getting-started");
    await page.getByRole("button", { name: "Source" }).click();
    const panel = page.getByRole("complementary", { name: "Source" });
    await expect(panel.getByTestId("source-path")).toHaveText(
        "examples/react/src/examples/getting-started/index.tsx",
    );
    await expect(panel.locator("code")).toContainText(
        "export default function GettingStarted",
    );
});

test("names an unknown example instead of rendering nothing", async ({
    page,
}) => {
    await page.goto("/?example=nope");
    await expect(page.getByRole("main")).toContainText(
        "No example with id “nope”.",
    );
});

test("a scenario turns the Inspector on: the commands, the model and the state", async ({
    page,
}) => {
    await openEntry(page, "scenario=api/commands");
    await page.getByRole("button", { name: "Move build a day" }).click();
    await expect(page.getByTestId("result")).toContainText('"ok": true');
    await page.getByRole("button", { name: "Add a cycle (refused)" }).click();
    await expect(page.getByTestId("result")).toContainText('"ok": false');
});
