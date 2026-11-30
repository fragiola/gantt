// `Gantt.Cell` and `Gantt.TimelineCell` (D12): a row's gridcells. The list's cells are sticky at
// the inline start (give each one after the first its offset: `style="inset-inline-start: 240px"`),
// so the list and the timeline scroll as one grid and can never drift; the timeline cell is as wide
// as the time axis and holds the bar. One of them is the treegrid's tab stop (roving focus).
import type { AnyTypes, GanttTypes } from "@fragiola/gantt";
import { computed } from "vue";
import { useSlice, useTasks } from "../composables/use-gantt-value";
import { useGanttContext, useRowContext } from "../context";
import { type PartComposableResult, px, renderPart } from "../utils/part";
import {
    definePrimitive,
    type GanttComponent,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive";
import type { RenderSlot } from "../utils/render";
import { type TaskPartState, taskState } from "./row";

export type CellState<T extends GanttTypes = AnyTypes> = TaskPartState<T> & {
    /** its column, 0 the list's first, the column count the timeline cell's */
    column: number;
};

export interface CellProps extends PrimitiveProps {
    /** its column in the list (default 0): set it on every cell after the first */
    column?: number | undefined;
}

export type TimelineCellProps = PrimitiveProps;

export interface CellSlots<T extends GanttTypes = AnyTypes>
    extends RenderSlot<CellState<T>> {
    /** its content, with its state */
    default?: SlotFunction<CellState<T>>;
}

/**
 * A gridcell's part composable: a list cell's (`column`), or the timeline cell's (no column). Its
 * state and what goes on its element (the sticky cell's `inset-inline-start: 0` is a default
 * your style overrides).
 */
export function useCell<T extends GanttTypes = AnyTypes>(
    column?: () => number | undefined,
): PartComposableResult<CellState<T>> {
    const context = useGanttContext("Cell");
    const row = useRowContext("Cell");
    const { model, engine } = context;
    const at = useSlice(
        context,
        () => {
            const given = column?.();
            return given === undefined
                ? Number(engine.get("root-attributes")["aria-colcount"]) - 1
                : given;
        },
        "model",
    );
    const timeline = () => column?.() === undefined;
    const width = useSlice(context, () => model.get("axis").width, "model");
    const attributes = useSlice(
        context,
        () =>
            engine.get("gridcell-attributes-by", {
                taskId: row.value.row.taskId,
                column: at.value,
            }),
        "row",
        useTasks(() => row.value.row.taskId),
    );
    return {
        state: computed(
            () =>
                ({
                    ...taskState(row.value, attributes.value),
                    column: at.value,
                }) as CellState<T>,
        ),
        props: computed(() => ({
            ...attributes.value,
            style: timeline()
                ? {
                      position: "relative",
                      flex: "none",
                      inlineSize: px(width.value),
                  }
                : { position: "sticky", flex: "none", zIndex: 1 },
        })),
    };
}

/** The default of a list cell: at the inline start. */
const STICKY = { insetInlineStart: "0px" };

/** A cell of the task list: sticky at the inline start. */
export const Cell: GanttComponent<CellProps, CellSlots> = definePrimitive<
    CellProps,
    CellSlots
>("Cell", ["column", "as"], (props, context) => {
    const { state, props: part } = useCell(() => props.column ?? 0);
    return () =>
        renderPart(
            { tag: "div", as: props.as, context, base: STICKY },
            state.value,
            part.value,
        );
});

/** The row's timeline cell: as wide as the time axis; put the `Gantt.Bar` inside. */
export const TimelineCell: GanttComponent<TimelineCellProps, CellSlots> =
    definePrimitive<TimelineCellProps, CellSlots>(
        "TimelineCell",
        ["as"],
        (props, context) => {
            const { state, props: part } = useCell();
            return () =>
                renderPart(
                    { tag: "div", as: props.as, context },
                    state.value,
                    part.value,
                );
        },
    );
