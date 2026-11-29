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
import {
    LinkHandle,
    LinkPreview,
    linking,
} from "@fragiola/gantt-react/linking";
import { ChevronRight } from "lucide-react";
import { type SVGProps, useState } from "react";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useModelValue } from "../_kit/model";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

const FEATURES = [linking()] as const;

// Linking (`linking()`): drag from a bar's start or finish handle to another bar (its handle, or its
// body, which takes the nearer end); the two ends give the link's type. `LinkPreview` draws the link
// being made, and turns red where `model.can("link.add")` refuses (a cycle, a duplicate, a summary).
// By keyboard, Enter on a bar's timeline cell starts from its finish, Up and Down pick the target
// row, Left and Right its end, Enter makes the link and Escape cancels.
function document() {
    const doc = launchPlan();
    return { ...doc, links: doc.links?.slice(2) };
}

export default function Linking() {
    const [model] = useState(() =>
        createGanttModel<Types, typeof FEATURES>(document(), {
            now,
            features: FEATURES,
        }),
    );
    useThemeRowHeight(model);
    return (
        <div className={styles.page}>
            <LinkList model={model} />
            <Gantt.Root
                model={model}
                aria-label="Website launch"
                className={styles.root}
            >
                <Gantt.Scale className={styles.scale}>{scaleRow}</Gantt.Scale>
                <Gantt.Rows<Types>>{row}</Gantt.Rows>
                <Gantt.Links className={styles.links} render={linksLayer}>
                    {link}
                </Gantt.Links>
                <LinkPreview className={styles.linkPreview} />
            </Gantt.Root>
        </div>
    );
}

/** The links, in words. */
function LinkList({ model }: { model: GanttModel<Types, typeof FEATURES> }) {
    const text = useModelValue(model, (m) =>
        m.state.links
            .map(
                (one) =>
                    `${nameOf(m.get("task-by", { id: one.fromTaskId }))} → ${nameOf(m.get("task-by", { id: one.toTaskId }))}`,
            )
            .join(", "),
    );
    return (
        <p role="status" className={styles.status}>
            {`Links: ${text}`}
        </p>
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
                    {task.type === "summary" ? null : (
                        <>
                            <LinkHandle
                                end="start"
                                className={styles.linkHandle}
                            />
                            <LinkHandle
                                end="finish"
                                className={styles.linkHandle}
                            />
                        </>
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
                    id="linking-arrow"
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
            markerEnd="url(#linking-arrow)"
        />
    );
}
