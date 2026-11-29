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
import {
    type CSSProperties,
    type SVGProps,
    useLayoutEffect,
    useRef,
    useState,
} from "react";
import { SegmentedControl } from "#/components/ui/segmented-control";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

type Mode = "both" | "list" | "chart";

const MODES: { mode: Mode; label: string }[] = [
    { mode: "both", label: "Both" },
    { mode: "list", label: "List" },
    { mode: "chart", label: "Chart" },
];

const MIN = 120;
const MAX = 480;

// Display modes and a resizer, as app code: the list only, the chart only, or both, chosen with a
// segmented control (the app hides parts by their `data-gantt-part`, so one treegrid stays one), and
// a separator of the app's that sets the list's width, a custom property, by pointer or by the
// arrow keys. The package ships no display mode and no resizer.
export default function DisplayModes() {
    const [model] = useState(() =>
        createGanttModel<Types>(launchPlan(), { now }),
    );
    useThemeRowHeight(model);
    const [mode, setMode] = useState<Mode>("both");
    const [width, setWidth] = useState(240);
    const drag = useRef<{ x: number; width: number } | null>(null);
    const rtl = () =>
        getComputedStyle(document.documentElement).direction === "rtl";
    const resize = (next: number) =>
        setWidth(Math.min(MAX, Math.max(MIN, Math.round(next))));
    // the engine measures the list's width when the chart resizes or the model commits: a new list
    // width alone is neither, so the same row height is set again (a commit, nothing changes)
    // biome-ignore lint/correctness/useExhaustiveDependencies: run on a mode or a width change
    useLayoutEffect(() => {
        model.run("settings.set", {
            settings: { rowHeight: model.get("row-height") },
        });
    }, [model, mode, width]);
    return (
        <div className={styles.page}>
            <div className={styles.toolbar}>
                <SegmentedControl.Root
                    aria-label="Show"
                    value={mode}
                    onValueChange={(value) => setMode(value as Mode)}
                >
                    {MODES.map(({ mode, label }) => (
                        <SegmentedControl.Item key={mode} value={mode}>
                            {label}
                        </SegmentedControl.Item>
                    ))}
                </SegmentedControl.Root>
            </div>
            <div className={styles.frame}>
                <Gantt.Root
                    model={model}
                    aria-label="Website launch"
                    data-mode={mode}
                    className={styles.chartRoot}
                    style={{ "--name": `${width}px` } as CSSProperties}
                >
                    <Gantt.Scale className={styles.scale}>
                        {scaleRow}
                    </Gantt.Scale>
                    <Gantt.Rows<Types>>{row}</Gantt.Rows>
                    <Gantt.Links className={styles.links} render={linksLayer}>
                        {link}
                    </Gantt.Links>
                </Gantt.Root>
                {mode === "both" ? (
                    // biome-ignore lint/a11y/useSemanticElements: a focusable separator is a widget (the window splitter pattern), not an <hr>
                    <div
                        role="separator"
                        aria-orientation="vertical"
                        aria-label="Task list width"
                        aria-valuenow={width}
                        aria-valuemin={MIN}
                        aria-valuemax={MAX}
                        tabIndex={0}
                        className={styles.resizer}
                        style={{ insetInlineStart: width + 1 }}
                        onKeyDown={(event) => {
                            const step = event.shiftKey ? 48 : 16;
                            const forward = rtl() ? "ArrowLeft" : "ArrowRight";
                            const back = rtl() ? "ArrowRight" : "ArrowLeft";
                            if (event.key === forward) resize(width + step);
                            else if (event.key === back) resize(width - step);
                            else if (event.key === "Home") resize(MIN);
                            else if (event.key === "End") resize(MAX);
                            else return;
                            event.preventDefault();
                        }}
                        onPointerDown={(event) => {
                            event.currentTarget.setPointerCapture(
                                event.pointerId,
                            );
                            drag.current = { x: event.clientX, width };
                        }}
                        onPointerMove={(event) => {
                            if (!drag.current) return;
                            const dx = event.clientX - drag.current.x;
                            resize(drag.current.width + (rtl() ? -dx : dx));
                        }}
                        onPointerUp={() => {
                            drag.current = null;
                        }}
                    />
                ) : null}
            </div>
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
                    id="display-modes-arrow"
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
            markerEnd="url(#display-modes-arrow)"
        />
    );
}
