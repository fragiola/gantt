// The examples' demo content: the task registry (every task's `data` is its name and its owner),
// the projects they show, and the large project built in code. Content only: no chart assembly,
// no styles. Copy what you need.
import type {
    GanttDocumentInput,
    GanttLink,
    GanttTypes,
    LinkType,
} from "@fragiola/gantt-angular";

/** The examples' registry: every task is an `item` named by its data. */
export interface Types extends GanttTypes {
    readonly kinds: {
        readonly item: { readonly name: string; readonly owner?: string };
    };
}

type TaskIn = GanttDocumentInput<Types>["tasks"][number];
type LinkIn = Omit<GanttLink, "id"> & { readonly id: string };

/** The examples' clock: Tuesday 2026-12-01, noon in New York (the e2e suite's too). */
export const NOW = Date.parse("2026-12-01T12:00:00-05:00");
export const now = () => NOW;

/** A task of `[start, end)`, its end exclusive (a one-day task ends the next day). */
export const task = (
    id: string,
    name: string,
    start: string,
    end: string,
    extra: Partial<TaskIn> = {},
): TaskIn =>
    ({
        id,
        type: "task",
        start,
        end,
        kind: "item",
        data: { name },
        ...extra,
    }) as TaskIn;

/** A summary task: its dates are its children's. */
export const summary = (
    id: string,
    name: string,
    extra: Partial<TaskIn> = {},
): TaskIn =>
    ({ id, type: "summary", kind: "item", data: { name }, ...extra }) as TaskIn;

/** A milestone: a point in time. */
export const milestone = (
    id: string,
    name: string,
    start: string,
    extra: Partial<TaskIn> = {},
): TaskIn =>
    ({
        id,
        type: "milestone",
        start,
        kind: "item",
        data: { name },
        ...extra,
    }) as TaskIn;

/** A link from a predecessor to a successor (finish-to-start unless told). */
export const link = (
    fromTaskId: string,
    toTaskId: string,
    type: LinkType = "finish-to-start",
    extra: Partial<LinkIn> = {},
): LinkIn => ({
    id: `${fromTaskId}-${toTaskId}`,
    fromTaskId,
    toTaskId,
    type,
    ...extra,
});

/** The span every December example shows: a few days before the work, a month after. */
export const DECEMBER = { start: "2026-11-29", end: "2027-01-10" } as const;

/** The website launch: two phases, five tasks, a milestone, four links. */
export function launchPlan(): GanttDocumentInput<Types> {
    return {
        version: 1,
        tasks: [
            summary("plan", "Planning"),
            task("design", "Design", "2026-12-01", "2026-12-04", {
                parentId: "plan",
                progress: 1,
            }),
            task("content", "Content", "2026-12-02", "2026-12-07", {
                parentId: "plan",
                progress: 0.6,
            }),
            summary("deliver", "Delivery"),
            task("build", "Build", "2026-12-07", "2026-12-12", {
                parentId: "deliver",
                progress: 0.2,
            }),
            task("test", "Test", "2026-12-12", "2026-12-16", {
                parentId: "deliver",
            }),
            milestone("launch", "Launch", "2026-12-16"),
        ],
        links: [
            link("design", "build"),
            link("content", "build"),
            link("build", "test"),
            link("test", "launch"),
        ],
        settings: { range: DECEMBER, cellWidth: 40, rowHeight: 36 },
    };
}

/** The product release: four phases of a quarter's work, nested, with milestones. */
export function releasePlan(): GanttDocumentInput<Types> {
    const tasks: TaskIn[] = [
        summary("discovery", "Discovery"),
        task("interviews", "User interviews", "2026-12-01", "2026-12-08", {
            parentId: "discovery",
            progress: 1,
        }),
        task("research", "Market research", "2026-12-03", "2026-12-10", {
            parentId: "discovery",
            progress: 0.8,
        }),
        milestone("brief", "Brief approved", "2026-12-11", {
            parentId: "discovery",
        }),
        summary("design-phase", "Design"),
        task("wireframes", "Wireframes", "2026-12-11", "2026-12-17", {
            parentId: "design-phase",
            progress: 0.5,
        }),
        task("visuals", "Visual design", "2026-12-16", "2026-12-24", {
            parentId: "design-phase",
            progress: 0.1,
        }),
        task("prototype", "Prototype", "2026-12-21", "2026-12-29", {
            parentId: "design-phase",
        }),
        summary("engineering", "Engineering"),
        summary("backend", "Back end", { parentId: "engineering" }),
        task("api", "API", "2026-12-28", "2027-01-08", { parentId: "backend" }),
        task("data", "Data model", "2026-12-28", "2027-01-04", {
            parentId: "backend",
        }),
        summary("frontend", "Front end", { parentId: "engineering" }),
        task("screens", "Screens", "2027-01-04", "2027-01-15", {
            parentId: "frontend",
        }),
        task("a11y", "Accessibility pass", "2027-01-13", "2027-01-19", {
            parentId: "frontend",
        }),
        summary("release", "Release"),
        task("qa", "QA", "2027-01-18", "2027-01-26", { parentId: "release" }),
        task("docs", "Documentation", "2027-01-18", "2027-01-23", {
            parentId: "release",
        }),
        milestone("ship", "Ship", "2027-01-27", { parentId: "release" }),
    ];
    return {
        version: 1,
        tasks,
        links: [
            link("interviews", "brief"),
            link("research", "brief"),
            link("brief", "wireframes"),
            link("wireframes", "visuals", "start-to-start"),
            link("visuals", "prototype"),
            link("prototype", "api"),
            link("data", "api", "start-to-start"),
            link("api", "screens"),
            link("screens", "a11y", "finish-to-finish"),
            link("a11y", "qa"),
            link("qa", "ship"),
            link("docs", "ship", "finish-to-start"),
        ],
        settings: {
            range: { start: "2026-11-29", end: "2027-02-07" },
            cellWidth: 32,
            rowHeight: 36,
        },
    };
}

/** The day `days` after `date` (`YYYY-MM-DD`). */
export function addDays(date: string, days: number): string {
    const [y, m, d] = date.split("-").map(Number) as [number, number, number];
    return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/**
 * A large project built in code: `phases` summaries of `perPhase` tasks each (10 000 tasks with the
 * defaults), every task linked to the next one and every 97th to the one three after it (10 000
 * links). Links only go forward, so there is no cycle.
 */
export function largeProject(
    phases = 100,
    perPhase = 99,
): GanttDocumentInput<Types> {
    const tasks: TaskIn[] = [];
    const leaves: string[] = [];
    for (let p = 0; p < phases; p++) {
        const phase = `phase-${p}`;
        tasks.push(summary(phase, `Phase ${p + 1}`));
        for (let i = 0; i < perPhase; i++) {
            const n = p * perPhase + i;
            const start = addDays("2026-12-01", Math.floor(n / 4) % 360);
            const id = `task-${n}`;
            leaves.push(id);
            tasks.push(
                task(id, `Task ${n + 1}`, start, addDays(start, 2 + (n % 5)), {
                    parentId: phase,
                    progress: (n % 10) / 10,
                }),
            );
        }
    }
    const links: LinkIn[] = [];
    for (let k = 0; k + 1 < leaves.length; k++) {
        links.push(link(leaves[k] as string, leaves[k + 1] as string));
    }
    for (let k = 0; links.length < phases * (perPhase + 1); k += 97) {
        const to = leaves[k + 3];
        if (!to) break;
        links.push(link(leaves[k] as string, to, "start-to-start"));
    }
    return {
        version: 1,
        tasks,
        links,
        settings: {
            range: { start: "2026-11-29", end: "2027-12-31" },
            cellWidth: 24,
            rowHeight: 36,
        },
    };
}
