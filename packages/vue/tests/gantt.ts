// The test chart, as packages/react's: a model of a small project, a host that runs frames at
// once, and templates of every primitive (compiled at runtime, as an app's single-file components
// would be: their slots are stable, as an app that wants the fewest re-renders writes them).
import {
    createGanttModel,
    type GanttDocumentInput,
    type GanttFeatures,
    type GanttModel,
    type GanttTask,
} from "@fragiola/gantt";
import { type Component, defineComponent } from "vue";
import { Gantt } from "../src";
import { Baseline } from "../src/baselines";
import { DragPreview, ProgressHandle, ResizeHandle } from "../src/drag";
import { LinkHandle, LinkPreview } from "../src/linking";
import { DropIndicator } from "../src/reorder";

let frames: (() => void)[] = [];

/** A host whose frames run on `flush` and whose timers never fire. */
export const host = {
    frame: (callback: () => void) => {
        frames.push(callback);
    },
    later: () => () => {},
    direction: () => "ltr",
};

/** Runs the pending frames (and the frames they ask for). */
export function flush(): void {
    for (let i = 0; i < 20 && frames.length > 0; i++) {
        const run = frames;
        frames = [];
        for (const frame of run) frame();
    }
}

/** The clock of every test model: 2026-12-01. */
export const now = () => Date.UTC(2026, 11, 1);

/** A day task. */
export const task = (
    id: string,
    start: string,
    end: string,
    extra: Partial<GanttTask> = {},
): GanttDocumentInput["tasks"][number] =>
    ({ id, type: "task", start, end, ...extra }) as GanttTask;

/** The small project: a summary of two tasks, a milestone, a link. */
export function project<const F extends GanttFeatures = readonly []>(
    features?: F,
): GanttModel<never, F> {
    return createGanttModel(
        {
            version: 1,
            tasks: [
                { id: "p", type: "summary" },
                task("a", "2026-12-01", "2026-12-03", { parentId: "p" }),
                task("b", "2026-12-03", "2026-12-05", { parentId: "p" }),
                { id: "m", type: "milestone", start: "2026-12-07" },
            ],
            links: [
                {
                    id: "l1",
                    fromTaskId: "a",
                    toTaskId: "b",
                    type: "finish-to-start",
                },
            ],
            settings: { cellWidth: 40, rowHeight: 32 },
        },
        { now, ...(features && { features }) },
    ) as unknown as GanttModel<never, F>;
}

/** A large project: `count` tasks in a row, one day each, each linked to the next. */
export function large<const F extends GanttFeatures = readonly []>(
    count: number,
    features?: F,
): GanttModel<never, F> {
    const tasks = [];
    const links = [];
    for (let i = 0; i < count; i++) {
        const day = (n: number) =>
            new Date(Date.UTC(2026, 0, n)).toISOString().slice(0, 10);
        tasks.push(task(`t${i}`, day(1 + (i % 300)), day(2 + (i % 300))));
        if (i > 0)
            links.push({
                id: `l${i}`,
                fromTaskId: `t${i - 1}`,
                toTaskId: `t${i}`,
                type: "finish-to-start" as const,
            });
    }
    return createGanttModel(
        {
            version: 1,
            tasks,
            links,
            settings: { cellWidth: 30, rowHeight: 32 },
        },
        { now, ...(features && { features }) },
    ) as unknown as GanttModel<never, F>;
}

/** The primitives as a template names them (`<Gantt.Row>`), the features' parts too. */
export const COMPONENTS: Record<string, Component> = {
    ...Object.fromEntries(
        Object.entries(Gantt).map(([name, part]) => [
            `Gantt.${name}`,
            part as Component,
        ]),
    ),
    Baseline: Baseline as Component,
    DragPreview: DragPreview as Component,
    DropIndicator: DropIndicator as Component,
    LinkHandle: LinkHandle as Component,
    LinkPreview: LinkPreview as Component,
    ProgressHandle: ProgressHandle as Component,
    ResizeHandle: ResizeHandle as Component,
};

/** A component of a template over the primitives, its props named. */
export function view(template: string, props: string[] = []): Component {
    return defineComponent({ components: COMPONENTS, props, template });
}

/** The scale, the rows and the links of every chart. */
export const PARTS = `
    <Gantt.Scale v-slot="{ index }">
        <Gantt.ScaleRow :index="index" v-slot="{ cell }">
            <Gantt.ScaleCell :cell="cell" />
        </Gantt.ScaleRow>
    </Gantt.Scale>
    <Gantt.Rows v-slot="{ task }">
        <Gantt.Row>
            <Gantt.Cell><Gantt.Toggle /></Gantt.Cell>
            <Gantt.TimelineCell>
                <Gantt.Bar><Gantt.Progress /></Gantt.Bar>
            </Gantt.TimelineCell>
        </Gantt.Row>
    </Gantt.Rows>
    <Gantt.Links v-slot="{ linkId }">
        <Gantt.Link :link-id="linkId" />
    </Gantt.Links>`;

/** The test chart of a model. */
export const Chart = view(
    `<Gantt.Root :model="model" :host="host" aria-label="Plan">${PARTS}</Gantt.Root>`,
    ["model", "host"],
);

/** The test chart's props. */
export const chartProps = (model: GanttModel<never, GanttFeatures>) => ({
    model,
    host,
});
