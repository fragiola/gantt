// `Gantt.Bar` (D10, D13, D14): a task's bar in its timeline cell, at `inset-inline-start` with its
// `inline-size` (0 for a milestone: center your own mark on its start). During a drag the dragged
// bar and its ancestors' bars follow the engine's preview, so a drag frame re-renders only them
// and their links; the model is changed once, by the drop.
import type {
    AnyTypes,
    DragPreview,
    GanttTypes,
    PreviewSpan,
} from "@fragiola/gantt";
import type * as React from "react";
import {
    type GanttContextValue,
    useGanttContext,
    useRowContext,
} from "../context";
import { reactAttributes, useSlice, useTasks } from "../hooks/use-gantt-value";
import { type TaskPartState, taskState } from "../rows/row";
import {
    type DivPrimitiveProps,
    type PartElement,
    useRender,
} from "../utils/render";

export type BarState<T extends GanttTypes = AnyTypes> = TaskPartState<T> & {
    /** its geometry: the preview's during a drag, else the model's */
    inlineStart: number;
    width: number;
    /** the progress shown (0–1): the preview's while dragging the progress handle */
    progress: number;
};

export interface BarProps<T extends GanttTypes = AnyTypes>
    extends DivPrimitiveProps<BarState<T>> {
    children?: React.ReactNode;
}

/** @internal the drag preview, when it is the given task's or touches it */
export function usePreview(
    context: GanttContextValue,
    taskId: string,
): { span?: PreviewSpan | undefined; preview?: DragPreview | undefined } {
    return useSlice(
        context,
        () => {
            const preview = context.engine.get("drag-preview");
            if (!preview) return {};
            if (preview.taskId === taskId)
                return { span: preview.bar, preview };
            return {
                span: preview.ancestors.find((a) => a.taskId === taskId),
            };
        },
        "bar",
        useTasks(taskId),
    );
}

/** A bar's part hook: its state (`undefined` when the task has no bar) and its element's props. */
export function useBar<T extends GanttTypes = AnyTypes>():
    | { state: BarState<T>; part: PartElement }
    | undefined {
    const context = useGanttContext("Bar");
    const row = useRowContext("Bar");
    const taskId = row.row.taskId;
    const bar = useSlice(
        context,
        () => context.model.get("bar-by", { taskId }),
        "model",
    );
    const attributes = useSlice(
        context,
        () => context.engine.get("bar-attributes-by", { taskId }),
        "bar",
        useTasks(taskId),
    );
    const { span, preview } = usePreview(context, taskId);
    if (!bar || !attributes) return undefined;
    const at = span ?? bar;
    return {
        state: {
            ...taskState(row, attributes),
            inlineStart: at.inlineStart,
            width: at.width,
            progress:
                preview?.mode === "progress"
                    ? (preview.progress ?? 0)
                    : (row.task.progress ?? 0),
        } as BarState<T>,
        part: {
            props: reactAttributes(attributes),
            style: {
                position: "absolute",
                insetInlineStart: at.inlineStart,
                inlineSize: at.width,
            },
        },
    };
}

/** A task's bar: put a `Gantt.Progress` and the drag and linking handles inside. Nothing for a task without dates. */
export function Bar<T extends GanttTypes = AnyTypes>(
    props: BarProps<T>,
): React.ReactElement | null {
    const { children, ...rest } = props;
    const bar = useBar<T>();
    // without a bar the consumer's state functions are not called
    const element = useRender(
        "div",
        bar ? rest : {},
        bar?.state as BarState<T>,
        {
            ...bar?.part,
            props: { ...bar?.part.props, children },
        },
    );
    return bar ? element : null;
}
