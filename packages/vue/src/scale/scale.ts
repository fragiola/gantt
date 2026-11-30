// `Gantt.Scale`, `Gantt.ScaleRow` and `Gantt.ScaleCell` (D10, D12): the time scale, the treegrid's
// header rows, sticky at the block start. Each scale row renders only the cells in the engine's
// window (an upper row's first one starts before it); a cell is the same object from one window to
// the next, so a scroll frame renders only the cells entering it.
import type { ScaleCell as Cell, ScaleRow as Unit } from "@fragiola/gantt";
import { computed, h } from "vue";
import { flagsOf, useSlice } from "../composables/use-gantt-value";
import { useGanttContext } from "../context";
import { MemoCall, memoSlot, type ScopeNames } from "../utils/memo-call";
import { type PartComposableResult, px, renderPart } from "../utils/part";
import {
    definePrimitive,
    type GanttComponent,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive";
import type { RenderSlot } from "../utils/render";

export interface ScaleState {
    /** the scale rows' count */
    rowCount: number;
}

export type ScaleProps = PrimitiveProps;

export interface ScaleSlots extends RenderSlot<ScaleState> {
    /** renders one scale row (a `Gantt.ScaleRow`), top first: `v-slot="{ unit, index }"` */
    default?: SlotFunction<{ unit: Unit; index: number }>;
}

const SCALE_NAMES: ScopeNames = ["unit", "index"];

/** The scale header: sticky at the block start, above the rows. */
export const Scale: GanttComponent<ScaleProps, ScaleSlots> = definePrimitive<
    ScaleProps,
    ScaleSlots
>("Scale", ["as"], (props, context) => {
    const gantt = useGanttContext("Scale");
    const scales = useSlice(gantt, () => gantt.model.get("scales"), "model");
    const render = memoSlot(context.slots);
    return () => {
        const slot = render();
        return renderPart(
            {
                tag: "div",
                as: props.as,
                context,
                children: () =>
                    scales.value.map((unit, index) =>
                        h(MemoCall, {
                            key: index,
                            render: slot,
                            names: SCALE_NAMES,
                            a: unit,
                            b: index,
                        }),
                    ),
            },
            { rowCount: scales.value.length },
            {
                "data-gantt-part": "scale",
                role: "rowgroup",
                style: {
                    position: "sticky",
                    insetBlockStart: "0px",
                    zIndex: 2,
                    inlineSize: "max-content",
                    minInlineSize: "100%",
                },
            },
        );
    };
});

export interface ScaleRowState {
    /** its place, 0 the top row */
    index: number;
    unit: string;
    step: number;
}

export interface ScaleRowProps extends PrimitiveProps {
    /** its place among the scale rows (the `index` `Gantt.Scale` gives) */
    index: number;
}

export interface ScaleRowSlots extends RenderSlot<ScaleRowState> {
    /**
     * renders one cell (a `Gantt.ScaleCell`): `v-slot="{ cell }"`. Your list's header cells go
     * in the `#start` slot, before the cells
     */
    default?: SlotFunction<{ cell: Cell }>;
    /** what comes before the cells: your list's header cells, with the row's state */
    start?: SlotFunction<ScaleRowState>;
}

const CELL_NAMES: ScopeNames = ["cell"];

/** A row of the scale: as wide as the list and the axis; its cells are positioned in it. */
export const ScaleRow: GanttComponent<ScaleRowProps, ScaleRowSlots> =
    definePrimitive<ScaleRowProps, ScaleRowSlots>(
        "ScaleRow",
        ["index", "as"],
        (props, context) => {
            const gantt = useGanttContext("ScaleRow");
            const { model, engine } = gantt;
            const cells = useSlice(
                gantt,
                () => engine.get("visible-cells")[props.index] ?? [],
                "window",
            );
            const row = useSlice(
                gantt,
                () => {
                    const unit = model.get("scales")[props.index];
                    return [
                        unit?.unit,
                        unit?.step,
                        engine.get("viewport").list + model.get("axis").width,
                    ];
                },
                "layout",
            );
            const render = memoSlot(context.slots);
            return () => {
                const [unit, step, width] = row.value as [
                    string,
                    number,
                    number,
                ];
                const state = { index: props.index, unit, step };
                const slot = render();
                return renderPart(
                    {
                        tag: "div",
                        as: props.as,
                        context,
                        children: () => [
                            context.slots.start?.(state),
                            cells.value.map((cell) =>
                                h(MemoCall, {
                                    key: cell.start,
                                    render: slot,
                                    names: CELL_NAMES,
                                    a: cell,
                                }),
                            ),
                        ],
                    },
                    state,
                    {
                        "data-gantt-part": "scale-row",
                        "data-unit": unit,
                        role: "row",
                        "aria-rowindex": props.index + 1,
                        style: { position: "relative", inlineSize: px(width) },
                    },
                );
            };
        },
    );

export interface ScaleCellState {
    cell: Cell;
    today?: boolean;
    nonWorking?: boolean;
}

export interface ScaleCellProps extends PrimitiveProps {
    /** the cell (from `Gantt.ScaleRow`'s slot) */
    cell: Cell;
}

export interface ScaleCellSlots extends RenderSlot<ScaleCellState> {
    /** its label: format `cell.parts` (`Intl` parts) yourself */
    default?: SlotFunction<ScaleCellState>;
}

/** A scale cell's part composable: its state and its element's props. */
export function useScaleCell(
    cell: () => Cell,
): PartComposableResult<ScaleCellState> {
    const context = useGanttContext("ScaleCell");
    const { model, engine } = context;
    const attributes = useSlice(
        context,
        () => {
            const { start, end, unit } = cell();
            return model.get("cell-attributes-by", { start, end, unit });
        },
        "model",
    );
    const list = useSlice(context, () => engine.get("viewport").list, "layout");
    return {
        state: computed(() => ({ cell: cell(), ...flagsOf(attributes.value) })),
        props: computed(() => ({
            ...attributes.value,
            role: "columnheader",
            style: {
                position: "absolute",
                insetBlock: "0px",
                insetInlineStart: px(list.value + cell().inlineStart),
                inlineSize: px(cell().width),
            },
        })),
    };
}

/** A cell of a scale row, over its span of the axis. */
export const ScaleCell: GanttComponent<ScaleCellProps, ScaleCellSlots> =
    definePrimitive<ScaleCellProps, ScaleCellSlots>(
        "ScaleCell",
        ["cell", "as"],
        (props, context) => {
            const { state, props: part } = useScaleCell(() => props.cell);
            return () =>
                renderPart(
                    { tag: "div", as: props.as, context },
                    state.value,
                    part.value,
                );
        },
    );
