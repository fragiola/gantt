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
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf, spanText } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import { TaskEditor } from "./editor";
import * as styles from "./styles";

// A task editor, as app code: a click on a task (its row or its bar, a press that is not a gesture:
// `onTaskClick`) opens a dialog of the app's to edit its name, its dates and its progress. Saving
// runs one `batch`, so a refused date changes nothing. The package ships no editor and no dialog.
export default function TaskEditorExample() {
    const [model] = useState(() =>
        createGanttModel<Types>(launchPlan(), { now }),
    );
    useThemeRowHeight(model);
    const [editing, setEditing] = useState<string | null>(null);
    return (
        <div className={styles.page}>
            <p className={styles.status}>Click a task to edit it.</p>
            <Gantt.Root
                model={model}
                columns={2}
                aria-label="Website launch"
                className={styles.root}
                onTaskClick={(event) => {
                    // the toggle expands and collapses: not an edit
                    const target = event.event.target as Element | null;
                    if (target?.closest('[data-gantt-part="toggle"]')) return;
                    setEditing(event.taskId);
                }}
                onKeyDown={(event) => {
                    // Enter on a list cell opens its task's editor too
                    const cell = (event.target as Element).closest(
                        '[data-gantt-part="cell"]',
                    );
                    const id = cell
                        ?.closest("[data-task-id]")
                        ?.getAttribute("data-task-id");
                    if (event.key !== "Enter" || !id) return;
                    // the Enter that opens the dialog must not also press its first button
                    event.preventDefault();
                    setEditing(id);
                }}
            >
                <Gantt.Scale className={styles.scale}>{scaleRow}</Gantt.Scale>
                <Gantt.Rows<Types>>{row}</Gantt.Rows>
                <Gantt.Links className={styles.links} render={linksLayer}>
                    {link}
                </Gantt.Links>
            </Gantt.Root>
            <TaskEditor
                model={model}
                task={
                    editing === null
                        ? undefined
                        : model.get("task-by", { id: editing })
                }
                onClose={() => setEditing(null)}
            />
        </div>
    );
}

/** A task's dates, read from the model: a summary's follow its children. */
function Dates({ taskId }: { taskId: string }) {
    const span = useGanttValue((model) =>
        model.get("task-span-by", { taskId }),
    );
    return <>{spanText(span)}</>;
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
                    id="task-editor-arrow"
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
            markerEnd="url(#task-editor-arrow)"
        />
    );
}
