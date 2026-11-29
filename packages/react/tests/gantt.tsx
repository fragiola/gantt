// The test chart: a model of a small project, a host that runs frames at once, and a chart of every
// primitive with stable children functions (module functions), as an app that wants the fewest
// re-renders writes it.
import {
    createGanttModel,
    type GanttDocumentInput,
    type GanttFeatures,
    type GanttModel,
    type GanttTask,
    type Row,
    type ScaleCell,
    type ScaleRow,
} from "@fragiola/gantt";
import { Gantt } from "../src";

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

export function scaleCell(cell: ScaleCell) {
    return <Gantt.ScaleCell cell={cell} />;
}

export function scaleRow(_row: ScaleRow, index: number) {
    return <Gantt.ScaleRow index={index}>{scaleCell}</Gantt.ScaleRow>;
}

export function row(_task: GanttTask, _row: Row) {
    return (
        <Gantt.Row>
            <Gantt.Cell>
                <Gantt.Toggle />
            </Gantt.Cell>
            <Gantt.TimelineCell>
                <Gantt.Bar>
                    <Gantt.Progress />
                </Gantt.Bar>
            </Gantt.TimelineCell>
        </Gantt.Row>
    );
}

export function link(linkId: string) {
    return <Gantt.Link linkId={linkId} />;
}

/** The test chart of a model. */
export function Chart(props: { model: GanttModel<never, GanttFeatures> }) {
    return (
        <Gantt.Root model={props.model} host={host} aria-label="Plan">
            <Gantt.Scale>{scaleRow}</Gantt.Scale>
            <Gantt.Rows>{row}</Gantt.Rows>
            <Gantt.Links>{link}</Gantt.Links>
        </Gantt.Root>
    );
}
