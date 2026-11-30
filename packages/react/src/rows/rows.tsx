// `Gantt.Rows` (D11): the rows' layer, as tall as every visible row, rendering only the rows in the
// engine's window (overscan included, the focused row pinned). The children function runs once per
// row and again only when the row's layout, its index, its task or the function itself changed:
// one `task.update` renders that row alone, and a scroll frame only the rows entering the window.
import type { AnyTypes, GanttTask, GanttTypes, Row } from "@fragiola/gantt";
import * as React from "react";
import { RowContext, useGanttContext } from "../context";
import { useSlice } from "../hooks/use-gantt-value";
import { type DivPrimitiveProps, useRender } from "../utils/render";

export interface RowsState {
    /** the visible rows' count (every row whose ancestors are expanded) */
    rowCount: number;
}

export interface RowsProps<T extends GanttTypes = AnyTypes>
    extends DivPrimitiveProps<RowsState> {
    /**
     * renders one row: its task (typed by the registry) and its layout row. Pass a stable
     * function (declared outside the component, or `useCallback`) for the fewest re-renders
     */
    children: (task: GanttTask<T>, row: Row) => React.ReactNode;
}

interface SlotProps {
    render: (task: GanttTask, row: Row) => React.ReactNode;
    row: Row;
    index: number;
}

/** One row's call of the children function, with its own subscription to its task. */
const RowSlot = React.memo(function RowSlot({ render, row, index }: SlotProps) {
    const context = useGanttContext("Rows");
    const task = useSlice(
        context,
        () => context.model.get("task-by", { id: row.taskId }),
        "model",
    );
    const value = React.useMemo(
        () => task && { row, index, task },
        [row, index, task],
    );
    return value ? (
        <RowContext.Provider value={value}>
            {render(value.task, row)}
        </RowContext.Provider>
    ) : null;
});

/** The rows' layer: its block size is every visible row's, and it renders the window's rows. */
export function Rows<T extends GanttTypes = AnyTypes>(
    props: RowsProps<T>,
): React.ReactElement {
    const { children, ...rest } = props;
    const context = useGanttContext("Rows");
    const { model, engine, store } = context;
    const visible = useSlice(
        context,
        () => engine.get("visible-rows"),
        "window",
    );
    const size = useSlice(
        context,
        () => [model.get("rows").length, model.get("row-height")],
        "model",
    );
    const layer = React.useCallback(
        (element: Element | null) => store.setLayer("rows", element),
        [store],
    );
    return useRender(
        "div",
        rest,
        { rowCount: size[0] as number },
        {
            props: {
                "data-gantt-part": "rows",
                role: "rowgroup",
                children: visible.map(({ row, index }) => (
                    <RowSlot
                        key={row.taskId}
                        render={children as SlotProps["render"]}
                        row={row}
                        index={index}
                    />
                )),
            },
            style: {
                position: "relative",
                blockSize: (size[0] as number) * (size[1] as number),
            },
            ref: layer,
        },
    );
}
