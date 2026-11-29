"use client";

import {
    createGanttModel,
    Gantt,
    type GanttTask,
    type RenderedProps,
    type Row,
    type ScaleCell,
    type ScaleRow,
    useGanttValue,
} from "@fragiola/gantt-react";
import { ChevronRight } from "lucide-react";
import { type SVGProps, useState } from "react";
import { now, releasePlan, type Types } from "../_kit/data";
import { labelOf, nameOf, spanDays, spanStart } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

// A project plan: a task list of three columns (the name, the start, the length) beside the
// timeline, in one treegrid. `columns={3}` tells the root how many list cells a row has, so the
// timeline cell is the fourth column and the arrow keys walk them all: Right and Left along a row,
// Up and Down between rows, Home and End to its ends, Right and Left on a summary to expand and
// collapse it. The columns after the name are sticky too, each after the ones before it.
export default function ProjectPlan() {
    const [model] = useState(() =>
        createGanttModel<Types>(releasePlan(), { now }),
    );
    useThemeRowHeight(model);
    return (
        <div className={styles.page}>
            <Gantt.Root
                model={model}
                columns={3}
                aria-label="Product release plan"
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
                Length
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

/** A task's start and length: its own, or a summary's derived span (read from the model). */
function Span({ taskId, part }: { taskId: string; part: "start" | "length" }) {
    const span = useGanttValue((model) =>
        model.get("task-span-by", { taskId }),
    );
    return <>{part === "start" ? spanStart(span) : spanDays(span)}</>;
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
                <Span taskId={task.id} part="start" />
            </Gantt.Cell>
            <Gantt.Cell
                column={2}
                className={styles.dataCell}
                style={styles.column(2)}
            >
                <Span taskId={task.id} part="length" />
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
                    id="project-plan-arrow"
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
            markerEnd="url(#project-plan-arrow)"
        />
    );
}
