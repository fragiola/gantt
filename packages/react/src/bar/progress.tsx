// `Gantt.Progress`: a bar's progress, as an inline size of its percentage (the preview's while
// dragging the progress handle). Hidden from assistive technology: give the row or the bar's cell
// the progress as text if your app shows it.
import type * as React from "react";
import { useGanttContext, useRowContext } from "../context";
import { type DivPrimitiveProps, useRender } from "../utils/render";
import { usePreview } from "./bar";

export interface ProgressState {
    /** 0–1 */
    progress: number;
}

export interface ProgressProps extends DivPrimitiveProps<ProgressState> {
    children?: React.ReactNode;
}

/** The bar's progress (inside `Gantt.Bar`). */
export function Progress(props: ProgressProps): React.ReactElement {
    const { children, ...rest } = props;
    const context = useGanttContext("Progress");
    const { row, task } = useRowContext("Progress");
    const { preview } = usePreview(context, row.taskId);
    const progress =
        preview?.mode === "progress"
            ? (preview.progress ?? 0)
            : (task.progress ?? 0);
    return useRender(
        "div",
        rest,
        { progress },
        {
            props: {
                "data-gantt-part": "progress",
                "aria-hidden": "true",
                children,
            },
            style: { inlineSize: `${progress * 100}%` },
        },
    );
}
