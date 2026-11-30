// `Gantt.Row` (D12, D24): one visible task's `role="row"`, holding its list cells and its timeline
// cell, placed at its index. Its attributes are the engine's record (ARIA, `data-*`, the features'
// state), the same object while they do not change.
import type { AnyTypes, GanttTask, GanttTypes } from "@fragiola/gantt";
import { computed } from "vue";
import { flagsOf, useSlice, useTasks } from "../composables/use-gantt-value";
import {
    type GanttContextValue,
    type RowContextValue,
    useGanttContext,
    useRowContext,
} from "../context";
import { type PartComposableResult, px, renderPart } from "../utils/part";
import {
    definePrimitive,
    type GanttComponent,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive";
import type { RenderSlot } from "../utils/render";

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

// an intersection, as `BarState` and `CellState`: compared member by member, a registry's state
// is assignable to the default's (`TaskPartState` alone is invariant in `T`)
export type RowState<T extends GanttTypes = AnyTypes> = TaskPartState<T> & {
    /** its depth, 1 at the root */
    level: number;
};

export type RowProps = PrimitiveProps;

export interface RowSlots<T extends GanttTypes = AnyTypes>
    extends RenderSlot<RowState<T>> {
    /** its `Gantt.Cell`s and its `Gantt.TimelineCell`, with its state */
    default?: SlotFunction<RowState<T>>;
}

/** @internal a part's state from its task and its record */
export function taskState(
    row: RowContextValue,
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
export const useRowHeight = (context: GanttContextValue) =>
    useSlice(context, () => context.model.get("row-height"), "model");

/** A row's part composable (inside `Gantt.Rows`' slot): its state and what goes on its element. */
export function useRow<T extends GanttTypes = AnyTypes>(): PartComposableResult<
    RowState<T>
> {
    const context = useGanttContext("Row");
    const row = useRowContext("Row");
    const attributes = useSlice(
        context,
        () =>
            context.engine.get("row-attributes-by", {
                taskId: row.value.row.taskId,
            }),
        "row",
        useTasks(() => row.value.row.taskId),
    );
    const height = useRowHeight(context);
    return {
        state: computed(
            () =>
                taskState(
                    row.value,
                    attributes.value,
                ) as unknown as RowState<T>,
        ),
        props: computed(() => ({
            ...attributes.value,
            style: {
                position: "absolute",
                insetBlockStart: px(row.value.index * height.value),
                insetInlineStart: "0px",
                blockSize: px(height.value),
                inlineSize: "max-content",
                minInlineSize: "100%",
                display: "flex",
            },
        })),
    };
}

/** One row of the treegrid: put its `Gantt.Cell`s and its `Gantt.TimelineCell` inside. */
export const Row: GanttComponent<RowProps, RowSlots> = definePrimitive<
    RowProps,
    RowSlots
>("Row", ["as"], (props, context) => {
    const { state, props: part } = useRow();
    return () =>
        renderPart(
            { tag: "div", as: props.as, context },
            state.value,
            part.value,
        );
});
