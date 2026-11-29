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
import { drag, ResizeHandle } from "@fragiola/gantt-react/drag";
import {
    LinkHandle,
    LinkPreview,
    linking,
} from "@fragiola/gantt-react/linking";
import { ChevronRight, Redo2, Undo2 } from "lucide-react";
import {
    type SVGProps,
    useEffect,
    useState,
    useSyncExternalStore,
} from "react";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf, spanText } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import { UndoManager } from "../_kit/undo";
import * as styles from "./styles";

const FEATURES = [drag(), linking()] as const;

// Undo and redo, as app code (`_kit/undo.ts`): every commit that changes the tasks or the links is
// a step; undo and redo put the state back with one `batch`. A drag is one step (its drop runs one
// command). The buttons, and Ctrl+Z and Ctrl+Shift+Z (Cmd on a Mac), go back and forth.
export default function Undo() {
    const [model] = useState(() =>
        createGanttModel<Types, typeof FEATURES>(launchPlan(), {
            now,
            features: FEATURES,
        }),
    );
    const [undo] = useState(() => new UndoManager(model));
    useEffect(() => undo.dispose, [undo]);
    useThemeRowHeight(model);
    const history = useSyncExternalStore(
        undo.subscribe,
        undo.getSnapshot,
        undo.getSnapshot,
    );
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (
                !(event.ctrlKey || event.metaKey) ||
                event.key.toLowerCase() !== "z"
            )
                return;
            event.preventDefault();
            if (event.shiftKey) undo.redo();
            else undo.undo();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [undo]);
    const last = history.undoSteps.at(-1);
    return (
        <div className={styles.page}>
            <div className={styles.toolbar}>
                <p role="status" className={styles.title}>
                    {last
                        ? `Last step: ${last.command}`
                        : "Drag, resize or link a task."}
                </p>
                <button
                    type="button"
                    className={styles.button}
                    disabled={!history.canUndo}
                    onClick={() => undo.undo()}
                >
                    <Undo2 className={styles.icon} />
                    Undo
                </button>
                <button
                    type="button"
                    className={styles.button}
                    disabled={!history.canRedo}
                    onClick={() => undo.redo()}
                >
                    <Redo2 className={styles.icon} />
                    Redo
                </button>
            </div>
            <Gantt.Root
                model={model}
                columns={2}
                aria-label="Website launch"
                className={styles.root}
            >
                <Gantt.Scale className={styles.scale}>{scaleRow}</Gantt.Scale>
                <Gantt.Rows<Types>>{row}</Gantt.Rows>
                <Gantt.Links className={styles.links} render={linksLayer}>
                    {link}
                </Gantt.Links>
                <LinkPreview className={styles.link} />
            </Gantt.Root>
        </div>
    );
}

/** A task's dates, read from the model: a summary's follow its children. */
function Dates({ taskId }: { taskId: string }) {
    const span = useGanttValue((model) =>
        model.get("task-span-by", { taskId }),
    );
    return <>{spanText(span)}</>;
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
                Dates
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
                <Dates taskId={task.id} />
            </Gantt.Cell>
            <Gantt.TimelineCell
                className={styles.timeline}
                aria-label={nameOf(task)}
            >
                <Gantt.Bar className={styles.bar}>
                    {task.type === "milestone" ? (
                        <span className={styles.diamond} />
                    ) : (
                        <>
                            <Gantt.Progress className={styles.progress} />
                            <ResizeHandle
                                edge="end"
                                className={styles.resizeHandle}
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
                    id="undo-arrow"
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
            markerEnd="url(#undo-arrow)"
        />
    );
}
