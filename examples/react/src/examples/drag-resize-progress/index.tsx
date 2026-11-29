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
    useGanttValue,
} from "@fragiola/gantt-react";
import {
    DragPreview,
    type DragPreviewState,
    drag,
    ProgressHandle,
    ResizeHandle,
} from "@fragiola/gantt-react/drag";
import { ChevronRight } from "lucide-react";
import { type SVGProps, useEffect, useState } from "react";
import { launchPlan, now, type Types } from "../_kit/data";
import {
    dayBefore,
    dayText,
    labelOf,
    nameOf,
    percent,
    spanText,
} from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

const FEATURES = [drag()] as const;

// Drag, resize and progress (`drag()`): drag a bar to move it, a resize handle to move one of its
// ends, the progress handle to set how much is done. While it moves the model is not changed: the
// bar, its links and its summary follow the engine's preview, `DragPreview` shows the candidate
// dates over it, and the drop runs one command. By keyboard, Space on a bar's timeline cell grabs
// it, the arrows move it a day (Shift+arrows its end, Alt+Shift+arrows its start), Enter drops and
// Escape cancels; what happened is announced through the status line.
export default function DragResizeProgress() {
    const [model] = useState(() =>
        createGanttModel<Types, typeof FEATURES>(launchPlan(), {
            now,
            features: FEATURES,
        }),
    );
    useThemeRowHeight(model);
    const [announcement, setAnnouncement] = useState("");
    return (
        <div className={styles.page}>
            <Status model={model} announcement={announcement} />
            <Gantt.Root
                model={model}
                columns={2}
                aria-label="Website launch"
                className={styles.root}
                onAnnounce={(event) => {
                    const task = model.get("task-by", {
                        id: event.taskId ?? "",
                    });
                    setAnnouncement(
                        event.kind === "grab"
                            ? `Grabbed ${nameOf(task)}. Arrows move it, Enter drops it, Escape cancels.`
                            : event.kind === "move"
                              ? `${nameOf(task)}: ${dayText(event.start)} – ${dayText(event.end && dayBefore(event.end))}`
                              : event.kind === "cancel"
                                ? `Cancelled. ${nameOf(task)} did not move.`
                                : "",
                    );
                }}
            >
                <Gantt.Scale className={styles.scale}>{scaleRow}</Gantt.Scale>
                <Gantt.Rows<Types>>{row}</Gantt.Rows>
                <Gantt.Links className={styles.links} render={linksLayer}>
                    {link}
                </Gantt.Links>
                <DragPreview className={styles.preview}>
                    {previewDates}
                </DragPreview>
            </Gantt.Root>
        </div>
    );
}

/** The last change in words, for everyone (a screen reader reads a status). */
function Status({
    model,
    announcement,
}: {
    model: GanttModel<Types, typeof FEATURES>;
    announcement: string;
}) {
    const [text, setText] = useState("");
    useEffect(() => setText(announcement), [announcement]);
    useEffect(
        () =>
            model.subscribe((event) => {
                const { taskId } = event.payload as { taskId?: string };
                const task = model.get("task-by", { id: taskId ?? "" });
                if (!task) return;
                if (event.command === "task.set-progress")
                    setText(
                        `${nameOf(task)} is ${percent(task.progress)} done.`,
                    );
                else if (
                    event.command === "task.move" ||
                    event.command === "task.resize"
                )
                    setText(
                        `${nameOf(task)}: ${spanText(model.get("task-span-by", { taskId: task.id }))}`,
                    );
            }),
        [model],
    );
    return (
        <p role="status" className={styles.status}>
            {text}
        </p>
    );
}

/** The candidate dates over the dragged bar. */
function previewDates({ preview }: DragPreviewState) {
    return (
        <span className={styles.previewLabel}>
            {preview.mode === "progress"
                ? percent(preview.progress)
                : `${dayText(preview.start)} – ${dayText(preview.end && dayBefore(preview.end))}`}
        </span>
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
                Dates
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

/** A task's dates, read from the model: a summary's follow its children. */
function Dates({ taskId }: { taskId: string }) {
    const span = useGanttValue((model) =>
        model.get("task-span-by", { taskId }),
    );
    return <>{spanText(span)}</>;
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
                <Dates taskId={task.id} />
            </Gantt.Cell>
            <Gantt.TimelineCell
                className={styles.timeline}
                aria-label={nameOf(task)}
            >
                <Gantt.Bar className={styles.bar}>
                    {task.type === "milestone" ? (
                        <span className={styles.diamond} />
                    ) : task.type === "task" ? (
                        <>
                            <Gantt.Progress className={styles.progress}>
                                <ProgressHandle
                                    className={styles.progressHandle}
                                />
                            </Gantt.Progress>
                            <ResizeHandle
                                edge="start"
                                className={styles.resizeHandle}
                            />
                            <ResizeHandle
                                edge="end"
                                className={styles.resizeHandle}
                            />
                        </>
                    ) : null}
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
                    id="drag-resize-progress-arrow"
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
            markerEnd="url(#drag-resize-progress-arrow)"
        />
    );
}
