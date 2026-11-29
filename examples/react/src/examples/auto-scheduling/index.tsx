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
import { criticalPath } from "@fragiola/gantt-react/critical-path";
import { drag } from "@fragiola/gantt-react/drag";
import { scheduling } from "@fragiola/gantt-react/scheduling";
import { ChevronRight } from "lucide-react";
import { type SVGProps, useState } from "react";
import {
    DECEMBER,
    link as linkOf,
    milestone,
    now,
    type Types,
    task,
} from "../_kit/data";
import { labelOf, nameOf, spanText } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

const FEATURES = [scheduling(), criticalPath(), drag()] as const;

// Auto-scheduling (`scheduling()`) and the critical path (`criticalPath()`): every task starts as
// soon as its links allow (with a link's `lag`), and after each command only the moved task's
// successors are rescheduled, in the same step. Drag the first task later: everything after it is
// pushed. The critical path (the tasks with no slack: delaying one delays the end) carries
// `data-critical`, drawn red; the slack column says how much the others can slip.
function document() {
    return {
        version: 1 as const,
        tasks: [
            task("spec", "Specification", "2026-12-01", "2026-12-04"),
            task("backend", "Back end", "2026-12-04", "2026-12-11"),
            task("frontend", "Front end", "2026-12-04", "2026-12-09"),
            task("content", "Content", "2026-12-04", "2026-12-07"),
            task("integrate", "Integration", "2026-12-11", "2026-12-15"),
            task("review", "Review", "2026-12-15", "2026-12-17"),
            milestone("release", "Release", "2026-12-17"),
        ],
        links: [
            linkOf("spec", "backend"),
            linkOf("spec", "frontend"),
            linkOf("spec", "content"),
            linkOf("backend", "integrate"),
            linkOf("frontend", "integrate"),
            linkOf("content", "review", "finish-to-start", { lag: 1440 }),
            linkOf("integrate", "review"),
            linkOf("review", "release"),
        ],
        settings: { range: DECEMBER, cellWidth: 40 },
    };
}

export default function AutoScheduling() {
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
                aria-label="Release schedule"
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

/** A task's dates and its slack (critical: none), read from the model. */
function Slack({ taskId }: { taskId: string }) {
    const text = useGanttValue((model) => {
        const span = model.get("task-span-by", { taskId });
        const slack = model.get("task-slack-by", { taskId });
        const days = Math.round((slack ?? 0) / 1440);
        return `${spanText(span)} · ${
            slack === undefined ? "" : days <= 0 ? "critical" : `${days}d slack`
        }`;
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
                Dates · slack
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
                <Slack taskId={task.id} />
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
                    id="auto-scheduling-arrow"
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
            className={styles.criticalLink}
            markerEnd="url(#auto-scheduling-arrow)"
        />
    );
}
