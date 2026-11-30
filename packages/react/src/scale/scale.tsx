// `Gantt.Scale`, `Gantt.ScaleRow` and `Gantt.ScaleCell` (D10, D12): the time scale, the treegrid's
// header rows, sticky at the block start. Each scale row renders only the cells in the engine's
// window (an upper row's first one starts before it); a cell is the same object from one window to
// the next, so a scroll frame renders only the cells entering it.
import type { ScaleCell as Cell, ScaleRow as Unit } from "@fragiola/gantt";
import type * as React from "react";
import { useGanttContext } from "../context";
import { flagsOf, reactAttributes, useSlice } from "../hooks/use-gantt-value";
import { MemoCall } from "../utils/memo-call";
import {
    type DivPrimitiveProps,
    type PartElement,
    useRender,
} from "../utils/render";

export interface ScaleState {
    /** the scale rows' count */
    rowCount: number;
}

export interface ScaleProps extends DivPrimitiveProps<ScaleState> {
    /** renders one scale row (a `Gantt.ScaleRow`), top first; pass a stable function */
    children: (row: Unit, index: number) => React.ReactNode;
}

/** The scale header: sticky at the block start, above the rows. */
export function Scale(props: ScaleProps): React.ReactElement {
    const { children, ...rest } = props;
    const context = useGanttContext("Scale");
    const scales = useSlice(
        context,
        () => context.model.get("scales"),
        "model",
    );
    return useRender(
        "div",
        rest,
        { rowCount: scales.length },
        {
            props: {
                "data-gantt-part": "scale",
                role: "rowgroup",
                children: scales.map((unit, index) => (
                    <MemoCall
                        // biome-ignore lint/suspicious/noArrayIndexKey: a scale row is its place
                        key={index}
                        render={children}
                        args={[unit, index]}
                    />
                )),
            },
            style: {
                position: "sticky",
                insetBlockStart: 0,
                zIndex: 2,
                inlineSize: "max-content",
                minInlineSize: "100%",
            },
        },
    );
}

export interface ScaleRowState {
    /** its place, 0 the top row */
    index: number;
    unit: string;
    step: number;
}

export interface ScaleRowProps extends DivPrimitiveProps<ScaleRowState> {
    /** its place among the scale rows (the `index` `Gantt.Scale` gives) */
    index: number;
    /**
     * renders one cell (a `Gantt.ScaleCell`); pass a stable function. Your list's header cells go
     * through `render`, before `props.children`
     */
    children: (cell: Cell) => React.ReactNode;
}

/** A row of the scale: as wide as the list and the axis; its cells are positioned in it. */
export function ScaleRow(props: ScaleRowProps): React.ReactElement {
    const { index, children, ...rest } = props;
    const context = useGanttContext("ScaleRow");
    const { model, engine } = context;
    const cells = useSlice(
        context,
        () => engine.get("visible-cells")[index] ?? [],
        "window",
    );
    const [unit, step, width] = useSlice(
        context,
        () => {
            const row = model.get("scales")[index];
            return [
                row?.unit,
                row?.step,
                engine.get("viewport").list + model.get("axis").width,
            ];
        },
        "layout",
    ) as [string, number, number];
    return useRender(
        "div",
        rest,
        { index, unit, step },
        {
            props: {
                "data-gantt-part": "scale-row",
                "data-unit": unit,
                role: "row",
                "aria-rowindex": index + 1,
                children: cells.map((cell) => (
                    <MemoCall
                        key={cell.start}
                        render={children}
                        args={[cell]}
                    />
                )),
            },
            style: { position: "relative", inlineSize: width },
        },
    );
}

export interface ScaleCellState {
    cell: Cell;
    today?: boolean;
    nonWorking?: boolean;
}

export interface ScaleCellProps extends DivPrimitiveProps<ScaleCellState> {
    /** the cell (from `Gantt.ScaleRow`'s children function) */
    cell: Cell;
    /** its label: format `cell.parts` (`Intl` parts) yourself */
    children?: React.ReactNode;
}

/** A scale cell's part hook: its state and its element's props. */
export function useScaleCell(cell: Cell): {
    state: ScaleCellState;
    part: PartElement;
} {
    const context = useGanttContext("ScaleCell");
    const { model, engine } = context;
    const attributes = useSlice(
        context,
        () =>
            model.get("cell-attributes-by", {
                start: cell.start,
                end: cell.end,
                unit: cell.unit,
            }),
        "model",
    );
    const list = useSlice(context, () => engine.get("viewport").list, "layout");
    return {
        state: { cell, ...flagsOf(attributes) },
        part: {
            props: { ...reactAttributes(attributes), role: "columnheader" },
            style: {
                position: "absolute",
                insetBlock: 0,
                insetInlineStart: list + cell.inlineStart,
                inlineSize: cell.width,
            },
        },
    };
}

/** A cell of a scale row, over its span of the axis. */
export function ScaleCell(props: ScaleCellProps): React.ReactElement {
    const { cell, children, ...rest } = props;
    const { state, part } = useScaleCell(cell);
    return useRender("div", rest, state, {
        ...part,
        props: { ...part.props, children },
    });
}
