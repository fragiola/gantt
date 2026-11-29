"use client";

import {
    createGanttModel,
    Gantt,
    type GanttTask,
    type RenderedProps,
    type Row,
    type ScaleCell,
    type ScaleRow,
} from "@fragiola/gantt-react";
import { DropIndicator, reorder } from "@fragiola/gantt-react/reorder";
import { ChevronRight, GripVertical } from "lucide-react";
import { type SVGProps, useState } from "react";
import {
    DECEMBER,
    link as linkOf,
    now,
    summary,
    type Types,
    task,
} from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

const FEATURES = [reorder()] as const;

// Reorder and indent (`reorder()`): drag a row by its list cell to another place (`DropIndicator`
// shows where: before, after, or inside a summary), or, on a focused row, Alt+Up and Alt+Down move
// it among its siblings, Alt+Right indents it under the summary before it and Alt+Left outdents
// it. The whole branch moves, and a move into its own descendants is refused. The list and the
// timeline are one row each, so they never drift apart.
function document() {
    return {
        version: 1 as const,
        tasks: [
            summary("backlog", "Backlog"),
            task("audit", "Audit", "2026-12-01", "2026-12-03", {
                parentId: "backlog",
            }),
            task("specs", "Write specs", "2026-12-03", "2026-12-07", {
                parentId: "backlog",
            }),
            summary("sprint", "Sprint 1"),
            task("login", "Login page", "2026-12-07", "2026-12-10", {
                parentId: "sprint",
            }),
            task("search", "Search", "2026-12-08", "2026-12-12", {
                parentId: "sprint",
            }),
            task("billing", "Billing", "2026-12-10", "2026-12-15"),
            task("reports", "Reports", "2026-12-14", "2026-12-18"),
            task("polish", "Polish", "2026-12-17", "2026-12-21"),
        ],
        links: [linkOf("specs", "login"), linkOf("billing", "reports")],
        settings: { range: DECEMBER, cellWidth: 40 },
    };
}

export default function ReorderAndIndent() {
    const [model] = useState(() =>
        createGanttModel<Types, typeof FEATURES>(document(), {
            now,
            features: FEATURES,
        }),
    );
    useThemeRowHeight(model);
    return (
        <div className={styles.page}>
            <p className={styles.status}>
                Drag a row by its name, or press Alt with the arrows on a
                focused row.
            </p>
            <Gantt.Root
                model={model}
                aria-label="Team backlog"
                className={styles.root}
            >
                <Gantt.Scale className={styles.scale}>{scaleRow}</Gantt.Scale>
                <Gantt.Rows<Types>>{row}</Gantt.Rows>
                <Gantt.Links className={styles.links} render={linksLayer}>
                    {link}
                </Gantt.Links>
                <DropIndicator className={styles.dropIndicator} />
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
                <GripVertical aria-hidden="true" className={styles.grip} />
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
                    id="reorder-and-indent-arrow"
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
            markerEnd="url(#reorder-and-indent-arrow)"
        />
    );
}
