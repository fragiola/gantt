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
} from "@fragiola/gantt-react";
import { ChevronRight } from "lucide-react";
import { type SVGProps, useCallback, useState } from "react";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import { ContextMenu, type MenuAt, type MenuItem } from "./menu";
import * as styles from "./styles";

/** The menu's actions for a model, each a list of commands. */
function itemsOf(model: GanttModel<Types>): readonly MenuItem[] {
    const placeAfter = (taskId: string) => {
        const parentId = model.get("task-by", { id: taskId })?.parentId;
        const siblings = model.get(
            "children-by",
            parentId === undefined ? {} : { taskId: parentId },
        );
        return {
            ...(parentId === undefined ? {} : { parentId }),
            index: siblings.indexOf(taskId) + 1,
        };
    };
    return [
        {
            label: "Add task below",
            commands: (taskId) => [
                {
                    command: "task.add",
                    payload: {
                        task: {
                            type: "task",
                            start: "2026-12-08",
                            end: "2026-12-10",
                            kind: "item",
                            data: { name: "New task" },
                        },
                        to: placeAfter(taskId),
                    },
                },
            ],
        },
        {
            label: "Mark complete",
            commands: (taskId) => [
                {
                    command: "task.set-progress",
                    payload: { taskId, progress: 1 },
                },
            ],
        },
        {
            label: "Delete task",
            commands: (taskId) => [
                { command: "task.remove", payload: { taskId } },
            ],
        },
    ];
}

// A context menu, as app code: a right click on a task's row (or Shift+F10, or the menu key, on a
// focused cell) opens the app's menu of actions for it, each run through the model and disabled
// where the model would refuse it. The package ships no menu: its commands and `model.can` are
// what a menu is made of.
export default function ContextMenuExample() {
    const [model] = useState(() =>
        createGanttModel<Types>(launchPlan(), { now }),
    );
    const [items] = useState(() => itemsOf(model));
    useThemeRowHeight(model);
    const [at, setAt] = useState<MenuAt | null>(null);
    const close = useCallback(() => setAt(null), []);
    const open = (target: EventTarget | null, x: number, y: number) => {
        const element = target as HTMLElement | null;
        const taskId = element
            ?.closest("[data-task-id]")
            ?.getAttribute("data-task-id");
        if (!taskId) return false;
        setAt({
            taskId,
            x,
            y,
            from: element?.closest<HTMLElement>("[tabindex]") ?? null,
        });
        return true;
    };
    return (
        <div className={styles.page}>
            <p className={styles.status}>
                Right-click a task, or press Shift+F10 on a focused cell.
            </p>
            <Gantt.Root
                model={model}
                aria-label="Website launch"
                className={styles.root}
                onContextMenu={(event) => {
                    if (open(event.target, event.clientX, event.clientY))
                        event.preventDefault();
                }}
                onKeyDown={(event) => {
                    if (
                        event.key !== "ContextMenu" &&
                        !(event.shiftKey && event.key === "F10")
                    )
                        return;
                    const box = (
                        event.target as HTMLElement
                    ).getBoundingClientRect();
                    if (open(event.target, box.left + 16, box.bottom))
                        event.preventDefault();
                }}
            >
                <Gantt.Scale className={styles.scale}>{scaleRow}</Gantt.Scale>
                <Gantt.Rows<Types>>{row}</Gantt.Rows>
                <Gantt.Links className={styles.links} render={linksLayer}>
                    {link}
                </Gantt.Links>
            </Gantt.Root>
            <ContextMenu model={model} at={at} items={items} onClose={close} />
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
                    id="context-menu-arrow"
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
            markerEnd="url(#context-menu-arrow)"
        />
    );
}
