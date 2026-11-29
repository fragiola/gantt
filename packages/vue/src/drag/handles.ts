// `ResizeHandle` and `ProgressHandle` (D15): parts of a bar that `drag()` takes a press on. Place
// them yourself (at the bar's edges, at its progress). Hidden from assistive technology: the
// keyboard moves and resizes a grabbed bar (Space, then the arrows).
import { useRowContext } from "../context";
import { renderPart } from "../utils/part";
import {
    definePrimitive,
    type GanttComponent,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive";
import type { RenderSlot } from "../utils/render";

export interface ResizeHandleState {
    /** the edge it moves */
    edge: "start" | "end";
}

export interface ResizeHandleProps extends PrimitiveProps {
    /** the edge it moves: the task's `start` or its `end` */
    edge: "start" | "end";
}

export interface ResizeHandleSlots extends RenderSlot<ResizeHandleState> {
    default?: SlotFunction<ResizeHandleState>;
}

/** A handle that resizes its bar from one edge (inside `Gantt.Bar`; `data-edge`). */
export const ResizeHandle: GanttComponent<
    ResizeHandleProps,
    ResizeHandleSlots
> = definePrimitive<ResizeHandleProps, ResizeHandleSlots>(
    "ResizeHandle",
    ["edge", "as"],
    (props, context) => {
        useRowContext("ResizeHandle");
        return () =>
            renderPart(
                { tag: "div", as: props.as, context },
                { edge: props.edge },
                {
                    "data-gantt-part": "resize-handle",
                    "data-edge": props.edge,
                    "aria-hidden": "true",
                },
            );
    },
);

export type ProgressHandleState = Record<string, never>;

export type ProgressHandleProps = PrimitiveProps;

export interface ProgressHandleSlots extends RenderSlot<ProgressHandleState> {
    default?: SlotFunction<ProgressHandleState>;
}

/** A handle that sets its bar's progress (inside `Gantt.Bar`). */
export const ProgressHandle: GanttComponent<
    ProgressHandleProps,
    ProgressHandleSlots
> = definePrimitive<ProgressHandleProps, ProgressHandleSlots>(
    "ProgressHandle",
    ["as"],
    (props, context) => {
        useRowContext("ProgressHandle");
        return () =>
            renderPart(
                { tag: "div", as: props.as, context },
                {},
                {
                    "data-gantt-part": "progress-handle",
                    "aria-hidden": "true",
                },
            );
    },
);
