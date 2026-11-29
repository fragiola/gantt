import {
    type CDPSession,
    expect,
    type Frame,
    type Page,
    test,
} from "@playwright/test";
import { bar, FRAMEWORK, openExample, pointIn, ROOT } from "./helpers";

// The examples' performance budgets (Epic #10), on a CPU slowed four times through the DevTools
// protocol (Chromium only: the `perf` project, config.ts, runs this file alone after every other
// spec). Shaped like Calendar's (fragiola/calendar, examples/shared/e2e/perf.spec.ts), same author
// and licence.
//
// - a scroll of the large project (10k tasks, 10k links): no long task over 50 ms;
// - a drag of drag-resize-progress: a frame's p95 at most 20 ms, the drop seen within 50 ms of the
//   release;
// - a zoom step of the zoom example: the new scale painted within 50 ms.
//
// Each measure is the median of 3 runs, each on a fresh page. In CI every budget is doubled: a
// shared runner is slower and noisier than a developer's machine (AGENTS.md records both). The
// sticky list cells inside the two-axis scroller (the core Epic's risk) are decided here: the
// scroll's budget holds with them.

const CI = Boolean(process.env.CI);
const SCALE = CI ? 2 : 1;
/** The budgets, in milliseconds (doubled in CI). */
const BUDGET = {
    longTask: 50 * SCALE,
    frameP95: 20 * SCALE,
    dropPainted: 50 * SCALE,
    zoomStep: 50 * SCALE,
};
const RUNS = 3;
/** The CPU slowdown: a mid-range phone's, about. */
const THROTTLE = 4;
/** Pointer moves of a drag, one per frame. */
const MOVES = 30;
/** The moves after which the drag is under way: past its threshold, its preview shown. */
const STARTED = 3;

/** What a run measured, from the page's own clock. */
interface Probe {
    /** frame durations while the pointer moved */
    frames: number[];
    /** long tasks while the pointer moved */
    longTasks: number[];
    /** from the release to the frame that shows the drop's target, or null */
    painted: number | null;
    /** the frame's viewport width when `watch` was first seen */
    paintedWidth: number | null;
}

test.skip(
    ({ browserName }) => browserName !== "chromium",
    "the CPU throttle is a DevTools protocol command",
);

// The probe, installed in every frame before it loads: the long tasks from the press, the frames
// once the drag is under way (its start, which measures the grid, is a long task's concern), and
// from the pointer's release (its capture listener) the first frame in which `watch`
// matches a visible element (a box and an opacity).
function probe() {
    const state = {
        recording: false,
        moving: false,
        frames: [] as number[],
        longTasks: [] as number[],
        watch: null as string | null,
        released: null as number | null,
        painted: null as number | null,
        paintedWidth: null as number | null,
        // the browser's own clock, frame and timer, kept before the fixed clock (installed after
        // this script) replaces them with its own, which run frame callbacks on a 16 ms grid
        now: performance.now.bind(performance),
        frame: requestAnimationFrame.bind(window),
        timeout: setTimeout.bind(window),
    };
    Object.assign(window, { __perf: state });
    // shown: a box, and an opacity through its ancestors (a held overlay's portal is transparent)
    const seen = (element: Element) => {
        const box = element.getBoundingClientRect();
        let opacity = 1;
        for (let at: Element | null = element; at; at = at.parentElement) {
            opacity *= Number(getComputedStyle(at).opacity);
        }
        return box.width > 0 && box.height > 0 && opacity > 0.05;
    };
    let last = 0;
    const frame = (time: number) => {
        if (state.moving && last) state.frames.push(time - last);
        last = time;
        if (state.released !== null && state.painted === null && state.watch) {
            const element = document.querySelector(state.watch);
            if (element && seen(element)) {
                state.painted = performance.now() - state.released;
                state.paintedWidth = innerWidth;
            }
        }
        state.frame(frame);
    };
    state.frame(frame);
    new PerformanceObserver((list) => {
        if (!state.recording) return;
        for (const entry of list.getEntries()) {
            state.longTasks.push(entry.duration);
        }
    }).observe({ type: "longtask" });
    addEventListener(
        "pointerup",
        () => {
            state.recording = false;
            state.moving = false;
            state.released = performance.now();
        },
        true,
    );
}

const readProbe = (frame: Frame): Promise<Probe> =>
    frame.evaluate(() => {
        const { frames, longTasks, painted, paintedWidth } = (
            window as unknown as { __perf: Probe }
        ).__perf;
        return { frames, longTasks, painted, paintedWidth };
    });

/**
 * The pause between two pointer moves: a 60 Hz mouse's. Timed in the test, not in the page, so
 * the page's main thread does nothing for it (a timer, not a wait for a state: `settled` is that).
 */
const pace = () => new Promise<void>((resolve) => setTimeout(resolve, 16));

const throttle = (cdp: CDPSession, rate: number) =>
    cdp.send("Emulation.setCPUThrottlingRate", { rate });

/**
 * Drags from a point to another in {@link MOVES} moves, one per frame, recording the long tasks
 * from the press and the frames from the {@link STARTED}th move, then releases and waits until the probe saw `watch` painted.
 */
async function measureDrag(
    page: Page,
    cdp: CDPSession,
    frame: Frame,
    from: { x: number; y: number },
    to: { x: number; y: number },
    watch: string,
): Promise<Probe> {
    await frame.evaluate((selector) => {
        const state = (window as unknown as { __perf: Record<string, unknown> })
            .__perf;
        Object.assign(state, { watch: selector, frames: [], longTasks: [] });
    }, watch);
    // the page done with its load (its chunks, its first measures) before the clock starts
    await frame.evaluate(
        () =>
            new Promise<void>((resolve) =>
                requestIdleCallback(() => resolve(), { timeout: 1000 }),
            ),
    );
    await throttle(cdp, THROTTLE);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await frame.evaluate(() => {
        (
            window as unknown as { __perf: { recording: boolean } }
        ).__perf.recording = true;
    });
    for (let move = 1; move <= MOVES; move++) {
        const k = move / MOVES;
        await page.mouse.move(
            from.x + (to.x - from.x) * k,
            from.y + (to.y - from.y) * k,
        );
        await pace();
        if (move === STARTED) {
            await frame.evaluate(() => {
                (
                    window as unknown as { __perf: { moving: boolean } }
                ).__perf.moving = true;
            });
        }
    }
    await page.mouse.up();
    await expect
        .poll(async () => (await readProbe(frame)).painted, {
            message: `${watch} painted after the drop`,
        })
        .not.toBeNull();
    const result = await readProbe(frame);
    // the next run loads at full speed
    await throttle(cdp, 1);
    return result;
}

const median = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor((sorted.length - 1) / 2)] ?? Number.NaN;
};

const p95 = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    return (
        sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ??
        0
    );
};

/**
 * Runs a measure {@link RUNS} times, each on a fresh load of the page (the probe installed in each
 * of its frames before they load), and returns the runs.
 */
async function runs(
    page: Page,
    measure: (cdp: CDPSession) => Promise<Probe>,
): Promise<Probe[]> {
    await page.addInitScript(probe);
    const cdp = await page.context().newCDPSession(page);
    const all: Probe[] = [];
    for (let run = 0; run < RUNS; run++) all.push(await measure(cdp));
    return all;
}

/** Records a test's medians: an annotation (the HTML report) and a line of the run's output. */
function record(report: Record<string, number>) {
    const description = JSON.stringify(report);
    test.info().annotations.push({ type: "perf", description });
    console.log(`perf (${FRAMEWORK}) ${test.info().title}: ${description}`);
}

/** The drag budgets: medians of the runs' long tasks, frame p95 and painted drop. */
function expectDragBudgets(all: Probe[]) {
    const report = {
        longestTask: median(all.map((run) => Math.max(0, ...run.longTasks))),
        frameP95: median(all.map((run) => p95(run.frames))),
        dropPainted: median(all.map((run) => run.painted ?? Number.NaN)),
    };
    record(report);
    expect(
        report.longestTask,
        "the longest task during the drag",
    ).toBeLessThanOrEqual(BUDGET.longTask);
    expect(
        report.frameP95,
        "a frame's p95 during the drag",
    ).toBeLessThanOrEqual(BUDGET.frameP95);
    expect(report.dropPainted, "the drop painted").toBeLessThanOrEqual(
        BUDGET.dropPainted,
    );
}

test.describe.configure({ mode: "serial" });

test("a drag runs at 60 fps and its drop is seen within 50 ms", async ({
    page,
}) => {
    const all = await runs(page, async (cdp) => {
        const stage = await openExample(page, "drag-resize-progress");
        const from = await pointIn(bar(stage, "build"), 0.5, 0.5);
        return measureDrag(
            page,
            cdp,
            page.mainFrame(),
            from,
            { x: from.x + 160, y: from.y },
            '[data-gantt-part="bar"][data-task-id="build"]:not([data-dragging])',
        );
    });
    expectDragBudgets(all);
});

/** Scrolls the chart in {@link MOVES} steps, one per frame, recording the long tasks. */
async function measureScroll(page: Page, cdp: CDPSession): Promise<Probe> {
    const frame = page.mainFrame();
    await frame.evaluate(() => {
        const state = (window as unknown as { __perf: Record<string, unknown> })
            .__perf;
        Object.assign(state, {
            frames: [],
            longTasks: [],
            recording: true,
            moving: true,
        });
    });
    await throttle(cdp, THROTTLE);
    for (let step = 1; step <= MOVES; step++) {
        await page
            .locator(ROOT)
            .first()
            .evaluate((el, n) => {
                el.scrollTop = n * 600;
                el.scrollLeft = n * 120;
            }, step);
        await pace();
    }
    await frame.evaluate(() => {
        const state = (window as unknown as { __perf: Record<string, unknown> })
            .__perf;
        Object.assign(state, { recording: false, moving: false });
    });
    const result = await readProbe(frame);
    await throttle(cdp, 1);
    return result;
}

test("a scroll of 10k tasks and 10k links has no long task over 50 ms", async ({
    page,
}) => {
    const all = await runs(page, async (cdp) => {
        await openExample(page, "large-project");
        return measureScroll(page, cdp);
    });
    const report = {
        longestTask: median(all.map((run) => Math.max(0, ...run.longTasks))),
        frameP95: median(all.map((run) => p95(run.frames))),
    };
    record(report);
    expect(
        report.longestTask,
        "the longest task while scrolling",
    ).toBeLessThanOrEqual(BUDGET.longTask);
    // the rows the window shows are rendered: the DOM follows the scroll
    await expect(page.locator('[data-gantt-part="row"]').first()).toBeVisible();
});

test("a zoom step paints its new scale within 50 ms", async ({ page }) => {
    const all: number[] = [];
    await page.addInitScript(probe);
    const cdp = await page.context().newCDPSession(page);
    for (let run = 0; run < RUNS; run++) {
        const stage = await openExample(page, "zoom");
        await expect(
            stage.getByRole("button", { name: "Zoom in" }),
        ).toBeVisible();
        await throttle(cdp, THROTTLE);
        // from the click to the first frame whose first scale cell has another width
        const painted = await page.evaluate(() => {
            const state = (
                window as unknown as {
                    __perf: {
                        now: () => number;
                        frame: (callback: () => void) => number;
                    };
                }
            ).__perf;
            const cell = () =>
                document
                    .querySelector(
                        '[data-gantt-part="scale-row"]:last-child [data-gantt-part="scale-cell"]',
                    )
                    ?.getBoundingClientRect().width;
            const before = cell();
            const button = [...document.querySelectorAll("button")].find(
                (one) =>
                    one.getAttribute("aria-label") === "Zoom in" ||
                    one.textContent === "Zoom in",
            ) as HTMLButtonElement;
            return new Promise<number>((resolve) => {
                const start = state.now();
                button.click();
                const check = () => {
                    if (cell() !== before) resolve(state.now() - start);
                    else state.frame(check);
                };
                state.frame(check);
            });
        });
        await throttle(cdp, 1);
        all.push(painted);
    }
    const report = { zoomStep: median(all) };
    record(report);
    expect(report.zoomStep, "the zoom step painted").toBeLessThanOrEqual(
        BUDGET.zoomStep,
    );
});
