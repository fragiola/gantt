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
import { ChevronRight } from "lucide-react";
import { type SVGProps, useState } from "react";
import { DECEMBER, link as linkOf, now, type Types, task } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

// The four link types, a pair of tasks each. A link runs from its predecessor to its successor; its
// type says which end of each it ties: finish-to-start (the successor starts after the predecessor
// finishes), start-to-start, finish-to-finish and start-to-finish. The core routes each path as
// logical points; the app draws it (`data-link-type` styles each type its own way here).
const PAIRS = [
    ["fs", "Finish to start", "finish-to-start"],
    ["ss", "Start to start", "start-to-start"],
    ["ff", "Finish to finish", "finish-to-finish"],
    ["sf", "Start to finish", "start-to-finish"],
] as const;

function document() {
    return {
        version: 1 as const,
        tasks: PAIRS.flatMap(([id, name], i) => {
            const day = 1 + i * 4;
            const at = (d: number) => `2026-12-${String(d).padStart(2, "0")}`;
            return [
                task(`${id}-a`, `${name}: A`, at(day), at(day + 3)),
                task(`${id}-b`, `${name}: B`, at(day + 2), at(day + 5)),
            ];
        }),
        links: PAIRS.map(([id, , type]) => linkOf(`${id}-a`, `${id}-b`, type)),
        settings: { range: DECEMBER, cellWidth: 40 },
    };
}

export default function LinkTypes() {
    const [model] = useState(() =>
        createGanttModel<Types>(document(), { now }),
    );
    useThemeRowHeight(model);
    return (
        <div className={styles.page}>
            <Gantt.Root
                model={model}
                aria-label="The four link types"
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
                    id="link-types-arrow"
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
            className={styles.typedLink}
            markerEnd="url(#link-types-arrow)"
        />
    );
}
