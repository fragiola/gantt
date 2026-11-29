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
import { drag } from "@fragiola/gantt-react/drag";
import { ChevronRight } from "lucide-react";
import { type SVGProps, useState } from "react";
import {
    DECEMBER,
    link as linkOf,
    milestone,
    now,
    summary,
    type Types,
    task,
} from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

const FEATURES = [drag()] as const;

// Right to left: the page is `dir="rtl"`, so time runs from the right (a Gantt's time axis is
// reading order). Bars and cells use logical properties (`inset-inline-start`), the list sticks to
// the inline start (the right), the links' layer is mirrored by the engine, and a grabbed bar's
// arrow keys follow the reading order: Left moves it later. The scale's labels are Arabic `Intl`
// parts (`settings.locale`).
function document() {
    return {
        version: 1 as const,
        tasks: [
            summary("plan", "التخطيط"),
            task("design", "التصميم", "2026-12-01", "2026-12-04", {
                parentId: "plan",
                progress: 1,
            }),
            task("content", "المحتوى", "2026-12-03", "2026-12-08", {
                parentId: "plan",
                progress: 0.5,
            }),
            task("build", "البناء", "2026-12-08", "2026-12-12", {
                progress: 0.2,
            }),
            milestone("launch", "الإطلاق", "2026-12-14"),
        ],
        links: [
            linkOf("design", "content", "start-to-start"),
            linkOf("content", "build"),
            linkOf("build", "launch"),
        ],
        settings: { range: DECEMBER, cellWidth: 40, locale: "ar-EG" },
    };
}

export default function RightToLeft() {
    const [model] = useState(() =>
        createGanttModel<Types, typeof FEATURES>(document(), {
            now,
            features: FEATURES,
        }),
    );
    useThemeRowHeight(model);
    return (
        <div dir="rtl" lang="ar" className={styles.page}>
            <Gantt.Root
                model={model}
                aria-label="خطة الإطلاق"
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
                المهمة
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
                    id="rtl-arrow"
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
            markerEnd="url(#rtl-arrow)"
        />
    );
}
