// `LinkHandle` (D16): a bar's part that `linking()` takes a press on, to draw a link from that end
// of the task. Place it yourself; hidden from assistive technology (Enter on a focused timeline
// cell starts linking by keyboard).
import type * as React from "react";
import { useRowContext } from "../context";
import { type DivPrimitiveProps, useRender } from "../utils/render";

export interface LinkHandleState {
    /** the task's end the link leaves from (or arrives at) */
    end: "start" | "finish";
}

export interface LinkHandleProps extends DivPrimitiveProps<LinkHandleState> {
    end: "start" | "finish";
    children?: React.ReactNode;
}

/** A handle that starts a link from its bar's start or finish (inside `Gantt.Bar`; `data-end`). */
export function LinkHandle(props: LinkHandleProps): React.ReactElement {
    const { end, children, ...rest } = props;
    useRowContext("LinkHandle");
    return useRender(
        "div",
        rest,
        { end },
        {
            props: {
                "data-gantt-part": "link-handle",
                "data-end": end,
                "aria-hidden": "true",
                children,
            },
        },
    );
}
