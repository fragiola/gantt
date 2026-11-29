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
import { zoom } from "@fragiola/gantt-react/zoom";
import { ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import { type SVGProps, useState } from "react";
import { now, releasePlan, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useModelValue } from "../_kit/model";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

// Three levels: years over months, months over weeks, months over days; it starts on days.
const FEATURES = [zoom({ level: 2 })] as const;

const LEVELS = ["Months", "Weeks", "Days"];

// Zoom (`zoom()`): Ctrl (or Cmd) and the wheel, or a trackpad's pinch, zoom anchored at the pointer
// (the date under it stays under it); within a level the cell width steps, past its bounds the
// level changes. The buttons run `zoom.in` and `zoom.out`, which keep the view's centre; the zoom is
// model state, so an assistant can zoom without a screen.
export default function Zoom() {
    const [model] = useState(() =>
        createGanttModel<Types, typeof FEATURES>(releasePlan(), {
            now,
            features: FEATURES,
        }),
    );
    useThemeRowHeight(model);
    return (
        <div className={styles.page}>
            <Toolbar model={model} />
            <Gantt.Root
                model={model}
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

function Toolbar({ model }: { model: GanttModel<Types, typeof FEATURES> }) {
    const zoomed = useModelValue(model, (m) => {
        const { level, cellWidth } = m.get("zoom-level");
        return `${LEVELS[level] ?? level}, ${cellWidth} px`;
    });
    const canIn = useModelValue(model, (m) => m.can("zoom.in", {}));
    const canOut = useModelValue(model, (m) => m.can("zoom.out", {}));
    return (
        <div className={styles.toolbar}>
            <p role="status" className={styles.title}>
                {zoomed}
            </p>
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
                    id="zoom-arrow"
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
            markerEnd="url(#zoom-arrow)"
        />
    );
}
