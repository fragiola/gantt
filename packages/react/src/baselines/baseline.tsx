// `Baseline` (D21): a task's baseline in its timeline cell (a sibling of its `Gantt.Bar`), at the
// baseline's `inset-inline-start` and `inline-size`. Nothing for a task without a baseline.
import type * as React from "react";
import { useGanttContext, useRowContext } from "../context";
import { useSlice } from "../hooks/use-gantt-value";
import { type DivPrimitiveProps, useRender } from "../utils/render";

export interface BaselineState {
    /** the baseline's geometry in the timeline cell */
    inlineStart: number;
    width: number;
}

export interface BaselineProps extends DivPrimitiveProps<BaselineState> {
    children?: React.ReactNode;
}

/** A task's baseline (inside `Gantt.TimelineCell`). */
export function Baseline(props: BaselineProps): React.ReactElement | null {
    const { children, ...rest } = props;
    const context = useGanttContext("Baseline");
    const { row } = useRowContext("Baseline");
    const bar = useSlice(
        context,
        () => context.model.get("baseline-bar-by", { taskId: row.taskId }),
        "model",
    );
    const element = useRender(
        "div",
        bar ? rest : {},
        { inlineStart: bar?.inlineStart ?? 0, width: bar?.width ?? 0 },
        {
            props: {
                "data-gantt-part": "baseline",
                "data-task-id": row.taskId,
                "aria-hidden": "true",
                children,
            },
            style: {
                position: "absolute",
                insetInlineStart: bar?.inlineStart,
                inlineSize: bar?.width,
            },
        },
    );
    return bar ? element : null;
}
