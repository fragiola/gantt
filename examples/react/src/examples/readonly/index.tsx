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
import { drag } from "@fragiola/gantt-react/drag";
import { ChevronRight } from "lucide-react";
import { type SVGProps, useState, useSyncExternalStore } from "react";
import { Switch } from "#/components/ui/switch";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

const FEATURES = [drag()] as const;

// Read only: `settings.readonly` refuses every editing command (`refused`, reason `readonly`), so
// with `drag()` installed nothing moves: a press on a bar is a tap, Space grabs nothing, and
// `model.can` says no to every edit. The root and every part carry `data-readonly`; the switch sets
// the setting, a command like any other.
function document() {
    const doc = launchPlan();
    return { ...doc, settings: { ...doc.settings, readonly: true } };
}

export default function Readonly() {
    const [model] = useState(() =>
        createGanttModel<Types, typeof FEATURES>(document(), {
            now,
            features: FEATURES,
        }),
    );
    useThemeRowHeight(model);
    return (
        <div className={styles.page}>
            <ReadonlySwitch model={model} />
            <Gantt.Root
                model={model}
                aria-label="Website launch, read only"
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

/** The setting, shown and changed: `settings.set`. */
function ReadonlySwitch({
    model,
}: {
    model: GanttModel<Types, typeof FEATURES>;
}) {
    const readonly = useSyncExternalStore(
        model.subscribe,
        () => model.is("readonly"),
        () => true,
    );
    return (
        <div className={styles.toolbar}>
            <Switch.Root
                aria-label="Read only"
                checked={readonly}
                onCheckedChange={(checked: boolean) =>
                    model.run("settings.set", {
                        settings: { readonly: checked },
                    })
                }
            >
                <Switch.Thumb />
            </Switch.Root>
            <span aria-hidden="true">Read only</span>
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
                    id="readonly-arrow"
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
            markerEnd="url(#readonly-arrow)"
        />
    );
}
