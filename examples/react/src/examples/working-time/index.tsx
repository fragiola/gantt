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
import { drag } from "@fragiola/gantt-react/drag";
import { workingTime } from "@fragiola/gantt-react/working-time";
import { ChevronRight } from "lucide-react";
import { type SVGProps, useState } from "react";
import { link as linkOf, milestone, now, type Types, task } from "../_kit/data";
import { labelOf, nameOf, spanText } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

const FEATURES = [workingTime(), drag()] as const;

// Working time (`workingTime()`): Monday to Friday, with the Christmas and New Year holidays as
// exceptions. Durations count working days: a task moved by a drag keeps its working length (its end
// skips the weekend), a moved start lands on a working day, and a resize snaps to working
// boundaries. Non-working scale cells carry `data-non-working`, which the theme shades.
function document() {
    return {
        version: 1 as const,
        tasks: [
            task("survey", "Site survey", "2026-12-14", "2026-12-17"),
            task("permits", "Permits", "2026-12-17", "2026-12-23"),
            task("foundation", "Foundation", "2026-12-28", "2027-01-05"),
            task("frame", "Framing", "2027-01-05", "2027-01-12"),
            milestone("handover", "Handover", "2027-01-12"),
        ],
        links: [
            linkOf("survey", "permits"),
            linkOf("permits", "foundation"),
            linkOf("foundation", "frame"),
            linkOf("frame", "handover"),
        ],
        settings: {
            range: { start: "2026-12-13", end: "2027-01-17" },
            cellWidth: 36,
            workingTime: {
                weekdays: [1, 2, 3, 4, 5],
                exceptions: [
                    { date: "2026-12-24", working: false },
                    { date: "2026-12-25", working: false },
                    { date: "2027-01-01", working: false },
                ],
            },
        },
    };
}

export default function WorkingTime() {
    const [model] = useState(() =>
        createGanttModel<Types, typeof FEATURES>(document(), {
            now,
            features: FEATURES,
        }),
    );
    useThemeRowHeight(model);
    return (
        <div className={styles.page}>
            <Gantt.Root
                model={model}
                columns={2}
                aria-label="Construction schedule"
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

/** A task's dates and its working days, read from the model. */
function Working({ taskId }: { taskId: string }) {
    const text = useGanttValue((model) => {
        const span = model.get("task-span-by", { taskId });
        const minutes = model.get("task-duration-by", { taskId }) ?? 0;
        const days = Math.round(minutes / 1440);
        return minutes > 0
            ? `${spanText(span)} · ${days} ${days === 1 ? "day" : "days"}`
            : spanText(span);
    });
    return <>{text}</>;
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
                Working days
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
                <Working taskId={task.id} />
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
                    id="working-time-arrow"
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
            markerEnd="url(#working-time-arrow)"
        />
    );
}
