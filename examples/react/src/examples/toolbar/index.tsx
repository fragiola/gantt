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
    useGanttRef,
} from "@fragiola/gantt-react";
import { reorder } from "@fragiola/gantt-react/reorder";
import { selection } from "@fragiola/gantt-react/selection";
import { zoom } from "@fragiola/gantt-react/zoom";
import {
    ChevronRight,
    ChevronsDownUp,
    ChevronsUpDown,
    IndentDecrease,
    IndentIncrease,
    Plus,
    Trash2,
    ZoomIn,
    ZoomOut,
} from "lucide-react";
import { type SVGProps, useState } from "react";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useModelValue } from "../_kit/model";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

const FEATURES = [
    selection({ mode: "single" }),
    reorder(),
    zoom({ level: 2 }),
] as const;

type Model = GanttModel<Types, typeof FEATURES>;

// A toolbar, as app code: buttons outside the chart that run commands on its model (add, delete,
// indent, outdent, expand and collapse every summary, zoom), each disabled when `model.can` says no,
// and the engine's `focus-task` to put the keyboard on a new task (a gantt ref reaches the engine
// from outside the root). The package ships no toolbar: the commands and their answers are its API.
export default function ToolbarExample() {
    const [model] = useState(() =>
        createGanttModel<Types, typeof FEATURES>(launchPlan(), {
            now,
            features: FEATURES,
        }),
    );
    useThemeRowHeight(model);
    const gantt = useGanttRef<Types, typeof FEATURES>();
    const add = () => {
        const selected = model.get("selected-task-ids")[0];
        const after = selected
            ? model.get("task-by", { id: selected })
            : undefined;
        const parentId = after?.type === "summary" ? after.id : after?.parentId;
        const siblings = model.get(
            "children-by",
            parentId ? { taskId: parentId } : {},
        );
        const result = model.run("task.add", {
            task: {
                type: "task",
                start: "2026-12-08",
                end: "2026-12-10",
                kind: "item",
                data: { name: "New task" },
            },
            to: {
                ...(parentId ? { parentId } : {}),
                index:
                    after && after.type !== "summary"
                        ? siblings.indexOf(after.id) + 1
                        : siblings.length,
            },
        });
        if (result.ok) {
            model.run("selection.set", { taskIds: [result.value.id] });
            gantt.current?.engine.run("focus-task", {
                taskId: result.value.id,
            });
        }
    };
    return (
        <div className={styles.page}>
            <Toolbar model={model} onAdd={add} />
            <Gantt.Root
                model={model}
                ganttRef={gantt}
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

/** Every summary expanded or collapsed: one batch. */
function expandAll(model: Model, expanded: boolean) {
    model.run("batch", {
        commands: model.state.tasks
            .filter((task) => task.type === "summary")
            .map((task) => ({
                command: "task.set-expanded",
                payload: { taskId: task.id, expanded },
            })),
    });
}

function Toolbar({ model, onAdd }: { model: Model; onAdd: () => void }) {
    const selected = useModelValue(model, (m) => m.get("selected-task-ids")[0]);
    const can = useModelValue(model, (m) =>
        selected
            ? [
                  m.can("task.remove", { taskId: selected }),
                  m.can("task.indent", { taskId: selected }),
                  m.can("task.outdent", { taskId: selected }),
              ].join()
            : "false,false,false",
    );
    const [canRemove, canIndent, canOutdent] = can
        .split(",")
        .map((v) => v === "true");
    const zoomed = useModelValue(model, (m) =>
        [m.can("zoom.in", {}), m.can("zoom.out", {})].join(),
    );
    const [canIn, canOut] = zoomed.split(",").map((v) => v === "true");
    const run = (command: "task.remove" | "task.indent" | "task.outdent") => {
        if (selected) model.run(command, { taskId: selected });
    };
    return (
        <div role="toolbar" aria-label="Plan" className={styles.toolbar}>
            <button type="button" className={styles.button} onClick={onAdd}>
                <Plus className={styles.icon} />
                Add task
            </button>
            <button
                type="button"
                className={styles.button}
                disabled={!canRemove}
                onClick={() => run("task.remove")}
            >
                <Trash2 className={styles.icon} />
                Delete
            </button>
            <button
                type="button"
                aria-label="Indent"
                className={styles.button}
                disabled={!canIndent}
                onClick={() => run("task.indent")}
            >
                <IndentIncrease className={styles.icon} />
            </button>
            <button
                type="button"
                aria-label="Outdent"
                className={styles.button}
                disabled={!canOutdent}
                onClick={() => run("task.outdent")}
            >
                <IndentDecrease className={styles.icon} />
            </button>
            <button
                type="button"
                aria-label="Expand all"
                className={styles.button}
                onClick={() => expandAll(model, true)}
            >
                <ChevronsUpDown className={styles.icon} />
            </button>
            <button
                type="button"
                aria-label="Collapse all"
                className={styles.button}
                onClick={() => expandAll(model, false)}
            >
                <ChevronsDownUp className={styles.icon} />
            </button>
            <button
                type="button"
                aria-label="Zoom out"
                className={styles.button}
                disabled={!canOut}
                onClick={() => model.run("zoom.out", {})}
            >
                <ZoomOut className={styles.icon} />
            </button>
            <button
                type="button"
                aria-label="Zoom in"
                className={styles.button}
                disabled={!canIn}
                onClick={() => model.run("zoom.in", {})}
            >
                <ZoomIn className={styles.icon} />
            </button>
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
                    id="toolbar-arrow"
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
            markerEnd="url(#toolbar-arrow)"
        />
    );
}
