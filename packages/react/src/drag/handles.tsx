// `ResizeHandle` and `ProgressHandle` (D15): parts of a bar that `drag()` takes a press on. Place
// them yourself (at the bar's edges, at its progress). Hidden from assistive technology: the
// keyboard moves and resizes a grabbed bar (Space, then the arrows).
import type * as React from "react";
import { useRowContext } from "../context";
import { type DivPrimitiveProps, useRender } from "../utils/render";

export interface ResizeHandleState {
    /** the edge it moves */
    edge: "start" | "end";
}

export interface ResizeHandleProps
    extends DivPrimitiveProps<ResizeHandleState> {
    /** the edge it moves: the task's `start` or its `end` */
    edge: "start" | "end";
    children?: React.ReactNode;
}

/** A handle that resizes its bar from one edge (inside `Gantt.Bar`; `data-edge`). */
export function ResizeHandle(props: ResizeHandleProps): React.ReactElement {
    const { edge, children, ...rest } = props;
    useRowContext("ResizeHandle");
    return useRender(
        "div",
        rest,
        { edge },
        {
            props: {
                "data-gantt-part": "resize-handle",
                "data-edge": edge,
                "aria-hidden": "true",
                children,
            },
        },
    );
}

export type ProgressHandleState = Record<string, never>;

export interface ProgressHandleProps
    extends DivPrimitiveProps<ProgressHandleState> {
    children?: React.ReactNode;
}

/** A handle that sets its bar's progress (inside `Gantt.Bar`). */
export function ProgressHandle(props: ProgressHandleProps): React.ReactElement {
    const { children, ...rest } = props;
    useRowContext("ProgressHandle");
    return useRender(
        "div",
        rest,
        {},
        {
            props: {
                "data-gantt-part": "progress-handle",
                "aria-hidden": "true",
                children,
            },
        },
    );
}
