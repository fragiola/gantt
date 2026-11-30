// `Gantt.Cell` and `Gantt.TimelineCell` (D12): a row's gridcells. The list's cells are sticky at
// the inline start (give each one after the first its offset: `style={{ insetInlineStart: 240 }}`),
// so the list and the timeline scroll as one grid and can never drift; the timeline cell is as wide
// as the time axis and holds the bar. One of them is the treegrid's tab stop (roving focus).
import type { AnyTypes, GanttTypes } from "@fragiola/gantt";
import type * as React from "react";
import { useGanttContext, useRowContext } from "../context";
import { reactAttributes, useSlice, useTasks } from "../hooks/use-gantt-value";
import {
    type DivPrimitiveProps,
    type PartElement,
    useRender,
} from "../utils/render";
import { type TaskPartState, taskState } from "./row";

export type CellState<T extends GanttTypes = AnyTypes> = TaskPartState<T> & {
    /** its column, 0 the list's first, the column count the timeline cell's */
    column: number;
};

export interface CellProps<T extends GanttTypes = AnyTypes>
    extends DivPrimitiveProps<CellState<T>> {
    /** its column in the list (default 0): set it on every cell after the first */
    column?: number | undefined;
    children?: React.ReactNode;
}

export type TimelineCellProps<T extends GanttTypes = AnyTypes> = Omit<
    CellProps<T>,
    "column"
>;

/**
 * A gridcell's part hook: a list cell's (`column`), or the timeline cell's (no column). Its state
 * and what goes on its element.
 */
export function useCell<T extends GanttTypes = AnyTypes>(
    column?: number,
): { state: CellState<T>; part: PartElement } {
    const context = useGanttContext("Cell");
    const row = useRowContext("Cell");
    const { model, engine } = context;
    const timeline = column === undefined;
    const at = useSlice(
        context,
        () =>
            timeline
                ? Number(engine.get("root-attributes")["aria-colcount"]) - 1
                : column,
        "model",
    );
    const width = useSlice(context, () => model.get("axis").width, "model");
    const attributes = useSlice(
        context,
        () =>
            engine.get("gridcell-attributes-by", {
                taskId: row.row.taskId,
                column: at,
            }),
        "row",
        useTasks(row.row.taskId),
    );
    return {
        state: { ...taskState(row, attributes), column: at } as CellState<T>,
        part: {
            props: reactAttributes(attributes),
            ...(timeline
                ? {
                      style: {
                          position: "relative",
                          flex: "none",
                          inlineSize: width,
                      },
                  }
                : {
                      base: { insetInlineStart: 0 },
                      style: { position: "sticky", flex: "none", zIndex: 1 },
                  }),
        },
    };
}

/** A cell of the task list: sticky at the inline start. */
export function Cell<T extends GanttTypes = AnyTypes>(
    props: CellProps<T>,
): React.ReactElement {
    const { column = 0, children, ...rest } = props;
    const { state, part } = useCell<T>(column);
    return useRender("div", rest, state, {
        ...part,
        props: { ...part.props, children },
    });
}

/** The row's timeline cell: as wide as the time axis; put the `Gantt.Bar` inside. */
export function TimelineCell<T extends GanttTypes = AnyTypes>(
    props: TimelineCellProps<T>,
): React.ReactElement {
    const { children, ...rest } = props;
    const { state, part } = useCell<T>();
    return useRender("div", rest, state, {
        ...part,
        props: { ...part.props, children },
    });
}
