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
import { ChevronRight, Trash2 } from "lucide-react";
import { type SVGProps, useCallback, useEffect, useRef, useState } from "react";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useModelValue } from "../_kit/model";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

// Deleting a link, as app code: a click on a link (`onLinkClick`, a press that is not a gesture)
// selects it, and a button of the app's removes it (`link.remove`), as does Delete while it is
// selected. Each link is drawn twice: a wide transparent stroke to hit, the visible one over it.
export default function LinkDelete() {
    const [model] = useState(() =>
        createGanttModel<Types>(launchPlan(), { now }),
    );
    useThemeRowHeight(model);
    const [selected, setSelected] = useState<string | null>(null);
    const done = useCallback(() => setSelected(null), []);
    return (
        <div className={styles.page}>
            <LinkBar model={model} linkId={selected} onDone={done} />
            <Gantt.Root
                model={model}
                aria-label="Website launch"
                className={styles.root}
                onLinkClick={(event) => setSelected(event.linkId)}
                onTaskClick={() => setSelected(null)}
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

/** The selected link and its delete button. */
function LinkBar({
    model,
    linkId,
    onDone,
}: {
    model: GanttModel<Types>;
    linkId: string | null;
    onDone: () => void;
}) {
    const text = useModelValue(model, (m) => {
        const one = linkId ? m.get("link-by", { id: linkId }) : undefined;
        return one
            ? `${nameOf(m.get("task-by", { id: one.fromTaskId }))} to ${nameOf(m.get("task-by", { id: one.toTaskId }))}`
            : "";
    });
    const button = useRef<HTMLButtonElement>(null);
    const remove = () => {
        if (linkId) model.run("link.remove", { linkId });
        onDone();
    };
    // a selected link's button takes the focus, and Delete removes the link
    useEffect(() => {
        if (!text) return;
        button.current?.focus();
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Delete" && linkId) {
                model.run("link.remove", { linkId });
                onDone();
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [text, linkId, model, onDone]);
    return (
        <div className={styles.toolbar}>
            <p role="status" className={styles.title}>
                {text ? `Link from ${text}` : "Click a link to select it."}
            </p>
            {text ? (
                <button
                    ref={button}
                    type="button"
                    aria-label={`Delete link from ${text}`}
                    className={styles.button}
                    onClick={remove}
                >
                    <Trash2 className={styles.icon} />
                    Delete link
                </button>
            ) : null}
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
                    id="link-delete-arrow"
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
    return <Gantt.Link linkId={linkId} render={hitAndLine} />;
}

/** A link drawn twice: a wide transparent stroke to hit, the visible line over it. */
function hitAndLine(props: RenderedProps<SVGElement>) {
    const { d, ...rest } = props as SVGProps<SVGGElement> & { d?: string };
    return (
        <g {...rest} className={styles.linkGroup}>
            <path d={d} className={styles.hit} />
            <path
                d={d}
                className={styles.link}
                markerEnd="url(#link-delete-arrow)"
            />
        </g>
    );
}
