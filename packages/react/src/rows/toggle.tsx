// `Gantt.Toggle`: expands or collapses its row's summary by pointer. Hidden from assistive
// technology and never focused: the keyboard expands and collapses from the row's cells (Right and
// Left, D12), and the row's `aria-expanded` tells the state.
import type * as React from "react";
import { useGanttContext, useRowContext } from "../context";
import { useSlice } from "../hooks/use-gantt-value";
import { type DivPrimitiveProps, useRender } from "../utils/render";

export interface ToggleState {
    /** the row is a summary with children */
    expandable: boolean;
    expanded: boolean;
}

export interface ToggleProps extends DivPrimitiveProps<ToggleState> {
    children?: React.ReactNode;
}

/** A row's expand toggle (a `span`; on a row that cannot expand it does nothing). */
export function Toggle(props: ToggleProps): React.ReactElement {
    const { children, ...rest } = props;
    const context = useGanttContext("Toggle");
    const { model } = context;
    const { row } = useRowContext("Toggle");
    const taskId = row.taskId;
    const expanded = useSlice(
        context,
        () => model.is("task-expanded", { taskId }),
        "model",
    );
    const state = { expandable: row.expandable, expanded };
    return useRender("span", rest, state, {
        props: {
            "data-gantt-part": "toggle",
            "aria-hidden": "true",
            ...(row.expandable ? {} : { "data-disabled": "" }),
            ...(row.expandable && expanded ? { "data-expanded": "" } : {}),
            onClick: () => {
                if (row.expandable) {
                    model.run("task.set-expanded", {
                        taskId,
                        expanded: !expanded,
                    });
                }
            },
            children,
        },
    });
}
