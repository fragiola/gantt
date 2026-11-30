// `Gantt.Row` (D12, D24): one visible task's `role="row"`, holding its list cells and its timeline
// cell, placed at its index. Its attributes are the engine's record (ARIA, `data-*`, the features'
// state), the same object while they do not change.
import type { AnyTypes, GanttTask, GanttTypes } from "@fragiola/gantt";
import type * as React from "react";
import {
    type GanttContextValue,
    useGanttContext,
    useRowContext,
} from "../context";
import {
    flagsOf,
    reactAttributes,
    useSlice,
    useTasks,
} from "../hooks/use-gantt-value";
import {
    type DivPrimitiveProps,
    type PartElement,
    useRender,
} from "../utils/render";

/** The state of a row, a cell or a bar: its task and its boolean attributes. */
export interface TaskPartState<T extends GanttTypes = AnyTypes> {
    task: GanttTask<T>;
    /** its index among the visible rows */
    index: number;
    /** its depth, 1 at the root */
    level: number;
    expanded?: boolean;
    summary?: boolean;
    milestone?: boolean;
    selected?: boolean;
    focused?: boolean;
    readonly?: boolean;
    critical?: boolean;
    dragging?: boolean;
    grabbed?: boolean;
    refused?: boolean;
}

export type RowState<T extends GanttTypes = AnyTypes> = TaskPartState<T>;

export interface RowProps<T extends GanttTypes = AnyTypes>
    extends DivPrimitiveProps<RowState<T>> {
    children?: React.ReactNode;
}

/** @internal a part's state from its task and its record */
export function taskState(
    row: {
        readonly index: number;
        readonly task: GanttTask;
        readonly row: { readonly level: number };
    },
    attributes: Record<string, string> | undefined,
): TaskPartState {
    return {
        task: row.task,
        index: row.index,
        level: row.row.level,
        ...flagsOf(attributes),
    };
}

/** @internal the row height */
export const useRowHeight = (context: GanttContextValue): number =>
    useSlice(context, () => context.model.get("row-height"), "model");

/** A row's part hook: its state and what goes on its element. */
export function useRow<T extends GanttTypes = AnyTypes>(): {
    state: RowState<T>;
    part: PartElement;
} {
    const context = useGanttContext("Row");
    const row = useRowContext("Row");
    const attributes = useSlice(
        context,
        () =>
            context.engine.get("row-attributes-by", { taskId: row.row.taskId }),
        "row",
        useTasks(row.row.taskId),
    );
    const height = useRowHeight(context);
    return {
        state: taskState(row, attributes) as unknown as RowState<T>,
        part: {
            props: reactAttributes(attributes),
            style: {
                position: "absolute",
                insetBlockStart: row.index * height,
                insetInlineStart: 0,
                blockSize: height,
                inlineSize: "max-content",
                minInlineSize: "100%",
                display: "flex",
            },
        },
    };
}

/** One row of the treegrid: put its `Gantt.Cell`s and its `Gantt.TimelineCell` inside. */
export function Row<T extends GanttTypes = AnyTypes>(
    props: RowProps<T>,
): React.ReactElement {
    const { children, ...rest } = props;
    const { state, part } = useRow<T>();
    return useRender("div", rest, state, {
        ...part,
        props: { ...part.props, children },
    });
}
