// `LinkHandle` (D16): a bar's part that `linking()` takes a press on, to draw a link from that end
// of the task. Place it yourself; hidden from assistive technology (Enter on a focused timeline
// cell starts linking by keyboard).
import { useRowContext } from "../context";
import { renderPart } from "../utils/part";
import {
    definePrimitive,
    type GanttComponent,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive";
import type { RenderSlot } from "../utils/render";

export interface LinkHandleState {
    /** the task's end the link leaves from (or arrives at) */
    end: "start" | "finish";
}

export interface LinkHandleProps extends PrimitiveProps {
    end: "start" | "finish";
}

export interface LinkHandleSlots extends RenderSlot<LinkHandleState> {
    default?: SlotFunction<LinkHandleState>;
}

/** A handle that starts a link from its bar's start or finish (inside `Gantt.Bar`; `data-end`). */
export const LinkHandle: GanttComponent<LinkHandleProps, LinkHandleSlots> =
    definePrimitive<LinkHandleProps, LinkHandleSlots>(
        "LinkHandle",
        ["end", "as"],
        (props, context) => {
            useRowContext("LinkHandle");
            return () =>
                renderPart(
                    { tag: "div", as: props.as, context },
                    { end: props.end },
                    {
                        "data-gantt-part": "link-handle",
                        "data-end": props.end,
                        "aria-hidden": "true",
                    },
                );
        },
    );
