// Shared test setup: small documents, and large generated ones for the benches and work counts.
import type {
    GanttFeature,
    GanttLink,
    GanttSettings,
    GanttTask,
} from "../src/index";
import {
    createGanttModel,
    type GanttDocumentInput,
} from "../src/model/gantt-model";

/** A leaf task. */
export const task = (
    id: string,
    start: string,
    end: string,
    more: Partial<GanttTask> = {},
): GanttTask => ({ id, type: "task", start, end, ...more }) as GanttTask;

/** A summary task. */
export const summary = (id: string, more: Partial<GanttTask> = {}): GanttTask =>
    ({ id, type: "summary", ...more }) as GanttTask;

/** A milestone. */
export const milestone = (
    id: string,
    start: string,
    more: Partial<GanttTask> = {},
): GanttTask => ({ id, type: "milestone", start, ...more }) as GanttTask;

/** A finish-to-start link (or another type). */
export const link = (
    id: string,
    fromTaskId: string,
    toTaskId: string,
    type: GanttLink["type"] = "finish-to-start",
    more: Partial<GanttLink> = {},
): GanttLink => ({ id, fromTaskId, toTaskId, type, ...more });

/** A document. */
export const doc = (
    tasks: GanttTask[],
    links: GanttLink[] = [],
    settings?: GanttSettings,
): GanttDocumentInput => ({
    version: 1,
    tasks,
    links,
    ...(settings ? { settings } : {}),
});

/** The fixed clock of the tests: 2026-12-01T12:00Z. */
export const NOW = Date.UTC(2026, 11, 1, 12);

/** A model of `tasks` and `links`, on the fixed clock. */
export function modelOf<const F extends readonly GanttFeature[] = readonly []>(
    tasks: GanttTask[],
    links: GanttLink[] = [],
    settings?: GanttSettings,
    features?: F,
) {
    return createGanttModel(doc(tasks, links, settings), {
        now: () => NOW,
        ...(features ? { features } : {}),
    });
}

/** The project of most tests: a summary of two linked tasks and a milestone. */
export function project(settings?: GanttSettings) {
    return modelOf(
        [
            summary("p"),
            task("a", "2026-12-01", "2026-12-03", { parentId: "p" }),
            task("b", "2026-12-03", "2026-12-05", { parentId: "p" }),
            milestone("m", "2026-12-10"),
        ],
        [link("l1", "a", "b"), link("l2", "b", "m")],
        settings,
    );
}

/** A seeded pseudo-random generator, [0, 1). */
export function random(seed: number): () => number {
    let x = seed >>> 0 || 1;
    return () => {
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        return (x >>> 0) / 4294967296;
    };
}

const DAYS = new Intl.DateTimeFormat("en-CA", {
    timeZone: "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});

/** A day `n` days after 2026-01-01, as YYYY-MM-DD. */
export const dayOf = (n: number): string =>
    DAYS.format(Date.UTC(2026, 0, 1) + n * 864e5);

/**
 * A large project: `groups` summaries of `size` tasks each, every task linked to the next one in
 * its group (finish-to-start) and to a task of the next group: about as many links as tasks.
 */
export function largeDocument(groups = 100, size = 100): GanttDocumentInput {
    const tasks: GanttTask[] = [];
    const links: GanttLink[] = [];
    for (let g = 0; g < groups; g++) {
        tasks.push(summary(`g${g}`));
        for (let i = 0; i < size; i++) {
            const start = g + i;
            tasks.push(
                task(`t${g}-${i}`, dayOf(start), dayOf(start + 1), {
                    parentId: `g${g}`,
                }),
            );
            if (i > 0)
                links.push(link(`l${g}-${i}`, `t${g}-${i - 1}`, `t${g}-${i}`));
        }
        if (g > 0)
            links.push(
                link(
                    `x${g}`,
                    `t${g - 1}-${size - 1}`,
                    `t${g}-0`,
                    "start-to-start",
                ),
            );
    }
    return { version: 1, tasks, links };
}
