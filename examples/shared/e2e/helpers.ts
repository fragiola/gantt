import {
    expect,
    type Frame,
    type FrameLocator,
    type Locator,
    type Page,
    test,
} from "@playwright/test";
import { examplesApp, listExampleSlugs } from "../scripts/examples-lib.ts";
import { THEMES, type ThemeName } from "../src/themes/themes.ts";
import { embedBase, frameworkOf, skipOrFail } from "./available.ts";

// The examples run in a framework's embed app, addressed by its directory URL (`…/?id=`, §5.1 of
// the site export contract), alone on the page: the stage is the page's own `data-testid="stage"`,
// and the site's Reset (which reloads the iframe) is a reload. Shaped like Calendar's
// (fragiola/calendar, examples/shared/e2e/helpers.ts), same author and licence.
//
// Every framework runs these specs (config.ts). They reach the examples only through what every
// adapter reproduces: `data-gantt-part`, `data-task-id`, `data-link-id`, `data-date`, roles and
// accessible names, `data-*` state and test ids the example sets itself; never a class name or a
// framework detail.
//
// The clock is fixed (Tuesday 2026-12-01, 12:00 in New York, the browser's zone: config.ts), so
// the examples' "today" never depends on the day the suite runs.

/** The framework under test, set by the app's playwright.config.ts. */
export const FRAMEWORK = frameworkOf(process.env.EXAMPLES_FRAMEWORK);
/** Where the e2e server mounts its embed (serve.ts). */
export const EMBED_BASE = embedBase(FRAMEWORK);
const AVAILABLE = listExampleSlugs(examplesApp(FRAMEWORK));
/** The framework's examples: a spec loops over these, never over a fixed list. */
export const EXAMPLES = AVAILABLE.map((slug) => ({ slug }));
export { THEMES };

/** The specs' "now": Tuesday 2026-12-01, 12:00 in New York. */
export const NOW = "2026-12-01T12:00:00-05:00";

/** The root of a chart: `data-gantt-part="root"`, the treegrid. */
export const ROOT = '[data-gantt-part="root"]';

type Scope = Page | FrameLocator | Locator;

/**
 * Skips the running test (or, at the top of a spec file, the whole file) when the framework has
 * not every one of these examples. A complete framework fails instead.
 */
export function requireExamples(...slugs: string[]) {
    const reason = skipOrFail(FRAMEWORK, AVAILABLE, slugs);
    test.skip(reason !== undefined, reason);
}

/** Fixes the page's clock at {@link NOW} (timers keep running), before it loads. */
export async function fixClock(page: Page) {
    await page.clock.setFixedTime(new Date(NOW));
}

/** Waits for a chart to mount and its engine to attach (its tab stop is the engine's first write). */
export async function mounted(scope: Scope) {
    await expect(scope.locator(ROOT).first()).toBeVisible();
    await expect(
        scope.locator(`${ROOT} [data-gantt-part][tabindex="0"]`).first(),
    ).toBeAttached();
}

/**
 * Opens an example in a theme and waits for its chart to mount, on the fixed clock. Skips the test
 * when the framework has no such example.
 */
export async function openExample(
    page: Page,
    slug: string,
    options: { theme?: ThemeName } = {},
) {
    requireExamples(slug);
    await fixClock(page);
    const params = new URLSearchParams({ id: slug });
    if (options.theme) params.set("theme", options.theme);
    await page.goto(`./?${params}`);
    const stage = page.getByTestId("stage");
    if (options.theme) {
        await expect(page.locator("body")).toHaveAttribute(
            "data-example-theme",
            options.theme,
        );
    }
    await mounted(stage);
    return stage;
}

/**
 * Opens an example as fragiola.com shows it: in an iframe of a same-origin page (serve.ts,
 * /host.html; `promote: "1"`: a host that promotes the frame over its page while a modal overlay
 * is open; `"mute"`: a host that says it can and never does).
 */
export async function openHosted(
    page: Page,
    query: { id: string; theme?: string; promote?: "1" | "mute" },
): Promise<FrameLocator> {
    requireExamples(query.id);
    await fixClock(page);
    await page.goto(`/host.html?${new URLSearchParams(query)}`);
    const frame = page.frameLocator('[data-testid="frame"]');
    await expect(frame.locator(ROOT).first()).toBeVisible();
    return frame;
}

/** The site's Reset: it reloads the example's frame. */
export async function reset(page: Page) {
    await page.reload();
    await expect(page.getByTestId("stage").locator(ROOT).first()).toBeVisible();
}

/** Collects console errors and uncaught exceptions for the page's lifetime. */
export function collectErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(String(error)));
    return errors;
}

/** The chart's treegrid (the first, or the one with this name). */
export function treegrid(scope: Scope, name?: string): Locator {
    return name === undefined
        ? scope.getByRole("treegrid").first()
        : scope.getByRole("treegrid", { name });
}

/** A part of a task: its row, its bar, its cells, a handle (`part`, by `data-gantt-part`). */
export const taskPart = (scope: Scope, taskId: string, part: string) =>
    scope.locator(
        `[data-gantt-part="${part}"][data-task-id="${taskId}"], [data-gantt-part="row"][data-task-id="${taskId}"] [data-gantt-part="${part}"]`,
    );

/** A task's row. */
export const row = (scope: Scope, taskId: string) =>
    scope.locator(`[data-gantt-part="row"][data-task-id="${taskId}"]`);

/** A task's bar. */
export const bar = (scope: Scope, taskId: string) =>
    scope.locator(`[data-gantt-part="bar"][data-task-id="${taskId}"]`);

/** A link's path. */
export const link = (scope: Scope, linkId: string) =>
    scope.locator(`[data-gantt-part="link"][data-link-id="${linkId}"]`);

/** Every rendered row's task id, top to bottom. */
export async function rowIds(scope: Scope): Promise<string[]> {
    const rows = scope.locator('[data-gantt-part="row"]');
    const ids = await rows.evaluateAll((elements) =>
        elements
            .map((el) => ({
                id: el.getAttribute("data-task-id") ?? "",
                index: Number(el.getAttribute("aria-rowindex")),
            }))
            .sort((a, b) => a.index - b.index)
            .map((one) => one.id),
    );
    return ids;
}

/** The element that has DOM focus: its part and its task. */
export function focused(page: Page | Frame) {
    return page.evaluate(() => {
        const element = document.activeElement as HTMLElement | null;
        return {
            part: element?.dataset.ganttPart,
            taskId: element?.closest<HTMLElement>("[data-task-id]")?.dataset
                .taskId,
            column: element?.getAttribute("aria-colindex") ?? undefined,
        };
    });
}

/** A point in a locator's box, at fractions of its width and height. */
export async function pointIn(locator: Locator, x = 0.5, y = 0.5) {
    const box = await locator.boundingBox();
    if (!box) throw new Error("no bounding box");
    return { x: box.x + box.width * x, y: box.y + box.height * y };
}

/** A mouse drag between two points, in steps, past the drag threshold. */
export async function drag(
    page: Page,
    from: { x: number; y: number },
    to: { x: number; y: number },
) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 6, from.y, { steps: 3 });
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
}

/**
 * Waits until a page (or a frame) has painted twice: every event queued before it has been
 * handled and its render committed. A negative check runs after it, never after a fixed delay.
 */
export async function settled(target: Page | Frame) {
    await target.evaluate(
        () =>
            new Promise<void>((resolve) =>
                requestAnimationFrame(() =>
                    requestAnimationFrame(() => resolve()),
                ),
            ),
    );
}

/** The frame of a hosted example (`openHosted`'s iframe). */
export function hostedFrame(page: Page): Frame {
    const frame = page.frames().find((one) => one !== page.mainFrame());
    if (!frame) throw new Error("no hosted frame");
    return frame;
}

/** Scrolls the chart's root to inline and block offsets (as a user's scroll would). */
export async function scrollChart(scope: Scope, inline: number, block: number) {
    await scope
        .locator(ROOT)
        .first()
        .evaluate(
            (el, [x, y]) => {
                el.scrollLeft = x as number;
                el.scrollTop = y as number;
            },
            [inline, block],
        );
}
