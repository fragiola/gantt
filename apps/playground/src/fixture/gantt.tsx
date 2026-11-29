// The unstyled fixture chart the playground's fixtures and scenarios share: every primitive and
// every feature part, with stable children functions (module functions), the treegrid named, the
// task's name as its row's content, and a live region fed by the engine's announcements. Its look
// is fixture.css: plain structural CSS on the part attributes, no theme. App code (AGENTS.md rule 5).
import {
    createGanttModel,
    Gantt,
    type GanttDocumentInput,
    type GanttFeature,
    type GanttModel,
    type GanttTask,
    type Row,
    type ScaleCell,
    type ScaleRow,
} from "@fragiola/gantt-react";
import { Baseline } from "@fragiola/gantt-react/baselines";
import {
    DragPreview,
    ProgressHandle,
    ResizeHandle,
} from "@fragiola/gantt-react/drag";
import { LinkHandle, LinkPreview } from "@fragiola/gantt-react/linking";
import { DropIndicator } from "@fragiola/gantt-react/reorder";
import { useState } from "react";

/** The fixtures' clock: Tuesday 2026-12-01, 12:00 UTC. */
export const NOW = Date.UTC(2026, 11, 1, 12);
export const now = () => NOW;

type Data = { readonly name?: string };

/** A task of the fixtures: its name in `data`. */
export function task(
    id: string,
    start: string,
    end: string,
    extra: Record<string, unknown> = {},
): GanttDocumentInput["tasks"][number] {
    return {
        id,
        type: "task",
        start,
        end,
        data: { name: id },
        ...extra,
    } as GanttDocumentInput["tasks"][number];
}

/** A small project: a summary of three tasks, a milestone, three links. */
export const PROJECT: GanttDocumentInput = {
    version: 1,
    tasks: [
        { id: "plan", type: "summary", data: { name: "Plan" } },
        task("design", "2026-12-01", "2026-12-04", {
            parentId: "plan",
            progress: 0.5,
        }),
        task("build", "2026-12-04", "2026-12-10", { parentId: "plan" }),
        task("test", "2026-12-10", "2026-12-12", { parentId: "plan" }),
        {
            id: "launch",
            type: "milestone",
            start: "2026-12-14",
            data: { name: "Launch" },
        },
        task("docs", "2026-12-07", "2026-12-11"),
    ],
    links: [
        {
            id: "l1",
            fromTaskId: "design",
            toTaskId: "build",
            type: "finish-to-start",
        },
        {
            id: "l2",
            fromTaskId: "build",
            toTaskId: "test",
            type: "finish-to-start",
        },
        {
            id: "l3",
            fromTaskId: "test",
            toTaskId: "launch",
            type: "finish-to-start",
        },
    ],
    settings: {
        cellWidth: 40,
        rowHeight: 32,
        range: { start: "2026-11-29", end: "2027-01-03" },
    },
};

/** A large project: `count` tasks under summaries of 100, each linked to the next. */
export function largeProject(count: number): GanttDocumentInput {
    const tasks: GanttDocumentInput["tasks"][number][] = [];
    const links: NonNullable<GanttDocumentInput["links"]>[number][] = [];
    const day = (n: number) =>
        new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
    let previous: string | undefined;
    for (let i = 0; i < count; i++) {
        if (i % 100 === 0) {
            tasks.push({
                id: `s${i / 100}`,
                type: "summary",
                data: { name: `Phase ${i / 100}` },
            });
        }
        const id = `t${i}`;
        tasks.push(
            task(id, day(i % 360), day((i % 360) + 1 + (i % 3)), {
                parentId: `s${Math.floor(i / 100)}`,
            }),
        );
        if (previous) {
            links.push({
                id: `l${i}`,
                fromTaskId: previous,
                toTaskId: id,
                type: "finish-to-start",
            });
        }
        previous = id;
    }
    links.push({
        id: "l0",
        fromTaskId: "t0",
        toTaskId: `t${count - 1}`,
        type: "start-to-start",
    });
    return {
        version: 1,
        tasks,
        links,
        settings: { cellWidth: 24, rowHeight: 28 },
    };
}

/** A model of a document and features, on the fixtures' clock. */
export function useFixtureModel<const F extends readonly GanttFeature[]>(
    json: GanttDocumentInput,
    features: F,
): GanttModel<never, F> {
    const [model] = useState(() => createGanttModel(json, { features, now }));
    return model as unknown as GanttModel<never, F>;
}

const nameOf = (task: GanttTask) =>
    (task.data as Data | undefined)?.name ?? task.id;

const label = (cell: ScaleCell) =>
    cell.parts
        .filter((part) => part.type !== "literal")
        .map((part) => part.value)
        .join(" ");

function scaleCell(cell: ScaleCell) {
    return <Gantt.ScaleCell cell={cell}>{label(cell)}</Gantt.ScaleCell>;
}

function scaleRow(_row: ScaleRow, index: number) {
    return (
        <Gantt.ScaleRow
            index={index}
            render={(props) => (
                <div {...props}>
                    {index === 0 ? (
                        // biome-ignore lint/a11y/useSemanticElements: a header cell of the treegrid's header row
                        // biome-ignore lint/a11y/useFocusableInteractive: the roving focus is on the rows' cells
                        <div role="columnheader" className="corner">
                            Task
                        </div>
                    ) : (
                        <div aria-hidden="true" className="corner" />
                    )}
                    {props.children}
                </div>
            )}
        >
            {scaleCell}
        </Gantt.ScaleRow>
    );
}

function row(task: GanttTask, _row: Row) {
    return (
        <Gantt.Row>
            <Gantt.Cell>
                <Gantt.Toggle>▸</Gantt.Toggle>
                <span>{nameOf(task)}</span>
            </Gantt.Cell>
            <Gantt.TimelineCell aria-label={nameOf(task)}>
                <Baseline />
                <Gantt.Bar>
                    <Gantt.Progress />
                    <ResizeHandle edge="start" />
                    <ResizeHandle edge="end" />
                    <ProgressHandle />
                    <LinkHandle end="start" />
                    <LinkHandle end="finish" />
                </Gantt.Bar>
            </Gantt.TimelineCell>
        </Gantt.Row>
    );
}

function link(linkId: string) {
    return <Gantt.Link linkId={linkId} />;
}

/** The fixture chart of a model, every part rendered (a feature's part renders nothing without it). */
export function FixtureGantt(props: {
    model: GanttModel<never, readonly GanttFeature[]>;
    label?: string;
    dir?: "ltr" | "rtl";
}) {
    const [said, say] = useState("");
    return (
        <div className="fixture" dir={props.dir}>
            <Gantt.Root
                model={props.model as unknown as GanttModel}
                className="chart"
                aria-label={props.label ?? "Project plan"}
                onAnnounce={(event) =>
                    say(
                        `${event.kind} ${event.taskId ?? ""} ${event.start ?? ""}`,
                    )
                }
            >
                <Gantt.Scale>{scaleRow}</Gantt.Scale>
                <Gantt.Rows>{row}</Gantt.Rows>
                <Gantt.Links>{link}</Gantt.Links>
                <DragPreview />
                <LinkPreview />
                <DropIndicator />
            </Gantt.Root>
            <p role="status" data-testid="announce">
                {said}
            </p>
        </div>
    );
}
