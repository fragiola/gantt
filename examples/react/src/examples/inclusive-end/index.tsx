"use client";

import {
    createGanttModel,
    Gantt,
    type GanttModel,
    type GanttTask,
    type RenderedProps,
    type Row,
    type ScaleCell,
    type ScaleRow,
    useGantt,
    useGanttValue,
} from "@fragiola/gantt-react";
import { ChevronRight } from "lucide-react";
import { type SVGProps, useState } from "react";
import { launchPlan, now, type Types } from "../_kit/data";
import { dayAfter, dayBefore, labelOf, nameOf, spanText } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

// An inclusive end, as app code: the document's ends are exclusive (a one-day task is
// `2026-12-01` → `2026-12-02`), which is right for arithmetic; people read the last day. The Finish
// column shows `end - 1 day` and writes back `finish + 1 day` (`task.update`), so the person sees
// and types the day the task finishes on.
export default function InclusiveEnd() {
    const [model] = useState(() =>
        createGanttModel<Types>(launchPlan(), { now }),
    );
    useThemeRowHeight(model);
    return (
        <div className={styles.page}>
            <Gantt.Root
                model={model}
                columns={3}
                aria-label="Website launch"
                className={styles.root}
            >
                <Gantt.Scale className={styles.scale}>{scaleRow}</Gantt.Scale>
                <Gantt.Rows<Types>>{row}</Gantt.Rows>
                <Gantt.Links className={styles.links} render={linksLayer}>
                    {link}
                </Gantt.Links>
            </Gantt.Root>
        </div>
    );
}

/** A date field of a task: its start, or its inclusive finish. */
function DateField({
    task,
    edge,
}: {
    task: GanttTask<Types>;
    edge: "start" | "finish";
}) {
    const { model } = useGantt<Types>();
    if (
        task.type === "summary" ||
        (edge === "finish" && task.type !== "task")
    ) {
        return <SpanText taskId={task.id} edge={edge} />;
    }
    const value =
        edge === "start"
            ? (task.start ?? "").slice(0, 10)
            : dayBefore(task.end ?? "");
    return (
        <input
            type="date"
            aria-label={`${nameOf(task)} ${edge}`}
            className={styles.dateInput}
            value={value}
            min={
                edge === "finish" ? (task.start ?? "").slice(0, 10) : undefined
            }
            onChange={(event) => {
                const day = event.target.value;
                if (!day) return;
                (model as GanttModel<Types>).run("task.update", {
                    taskId: task.id,
                    fields:
                        edge === "start"
                            ? { start: day }
                            : { end: dayAfter(day) },
                });
            }}
        />
    );
}

/** A summary's derived start or finish, as text. */
function SpanText({
    taskId,
    edge,
}: {
    taskId: string;
    edge: "start" | "finish";
}) {
    const text = useGanttValue((model) => {
        const span = model.get("task-span-by", { taskId });
        if (!span) return "";
        return spanText(
            edge === "start"
                ? { start: span.start, end: span.start }
                : { start: span.end - 86_400_000, end: span.end - 86_400_000 },
        );
    });
    return <>{text}</>;
}

function scaleRow(_unit: ScaleRow, index: number) {
    return (
        <Gantt.ScaleRow
            index={index}
            className={styles.scaleRow}
            render={index === 0 ? listHeader : listSpacer}
        >
            {scaleCell}
        </Gantt.ScaleRow>
    );
}

/** The top scale row starts with the list's column headers. */
function listHeader(props: RenderedProps) {
    return (
        <div {...props}>
            {/* biome-ignore lint/a11y/useSemanticElements: a header cell of the treegrid's header row */}
            {/* biome-ignore lint/a11y/useFocusableInteractive: the treegrid's roving focus is on its rows' cells */}
            <div role="columnheader" className={styles.listHeader}>
                Task
            </div>
            {/* biome-ignore lint/a11y/useSemanticElements: a header cell of the treegrid's header row */}
            {/* biome-ignore lint/a11y/useFocusableInteractive: the treegrid's roving focus is on its rows' cells */}
            <div
                role="columnheader"
                className={styles.columnHeader}
                style={styles.column(1)}
            >
                Start
            </div>
            {/* biome-ignore lint/a11y/useSemanticElements: a header cell of the treegrid's header row */}
            {/* biome-ignore lint/a11y/useFocusableInteractive: the treegrid's roving focus is on its rows' cells */}
            <div
                role="columnheader"
                className={styles.columnHeader}
                style={styles.column(2)}
            >
                Finish
            </div>
            {props.children}
        </div>
    );
}

/** The lower rows keep the list's place, with no header of their own. */
function listSpacer(props: RenderedProps) {
    return (
        <div {...props}>
            <div aria-hidden="true" className={styles.listSpacer} />
            {props.children}
        </div>
    );
}

function scaleCell(cell: ScaleCell) {
    return (
        <Gantt.ScaleCell cell={cell} className={styles.scaleCell}>
            {labelOf(cell)}
        </Gantt.ScaleCell>
    );
}

function row(task: GanttTask<Types>, _row: Row) {
    return (
        <Gantt.Row className={styles.row}>
            <Gantt.Cell className={styles.nameCell} style={styles.indent}>
                <Gantt.Toggle className={styles.toggle}>
                    <ChevronRight />
                </Gantt.Toggle>
                <span className={styles.name}>{nameOf(task)}</span>
            </Gantt.Cell>
            <Gantt.Cell
                column={1}
                className={styles.dataCell}
                style={styles.column(1)}
            >
                <DateField task={task} edge="start" />
            </Gantt.Cell>
            <Gantt.Cell
                column={2}
                className={styles.dataCell}
                style={styles.column(2)}
            >
                <DateField task={task} edge="finish" />
            </Gantt.Cell>
            <Gantt.TimelineCell
                className={styles.timeline}
                aria-label={nameOf(task)}
            >
                <Gantt.Bar className={styles.bar}>
                    {task.type === "milestone" ? (
                        <span className={styles.diamond} />
                    ) : (
                        <Gantt.Progress className={styles.progress} />
                    )}
                </Gantt.Bar>
            </Gantt.TimelineCell>
        </Gantt.Row>
    );
}

/** The links' layer, with the arrow its links end in. */
function linksLayer(props: RenderedProps<SVGElement>) {
    return (
        // biome-ignore lint/a11y/noSvgWithoutTitle: the links' layer is aria-hidden (its props)
        <svg {...(props as SVGProps<SVGSVGElement>)}>
            <defs>
                <marker
                    id="inclusive-end-arrow"
                    viewBox="0 0 8 8"
                    refX="7"
                    refY="4"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto-start-reverse"
                >
                    <path d="M0 0L8 4L0 8z" className={styles.arrow} />
                </marker>
            </defs>
            {props.children}
        </svg>
    );
}

function link(linkId: string) {
    return (
        <Gantt.Link
            linkId={linkId}
            className={styles.link}
            markerEnd="url(#inclusive-end-arrow)"
        />
    );
}
