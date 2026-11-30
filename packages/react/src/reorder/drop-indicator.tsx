// `DropIndicator` (D22): where a dragged row would land, in the rows' layer (a portal): a line
// before or after the target row (`data-drop-position="before|after"`, no block size: give it a
// border), or over a summary it would go inside (`"inside"`, the row's block size). Rendered once
// inside the root, it shows only while a row is dragged; `data-refused` when the move is refused.
import type { DropIndicator as Indicator } from "@fragiola/gantt";
import type * as React from "react";
import { useGanttContext } from "../context";
import { useSlice } from "../hooks/use-gantt-value";
import { usePortal } from "../utils/layer";
import { type DivPrimitiveProps, useRender } from "../utils/render";

export interface DropIndicatorState {
    indicator: Indicator;
}

export interface DropIndicatorProps
    extends DivPrimitiveProps<DropIndicatorState> {
    children?: React.ReactNode;
}

/** The drop indicator of a row drag. */
export function DropIndicator(props: DropIndicatorProps): React.ReactNode {
    const { children, ...rest } = props;
    const context = useGanttContext("DropIndicator");
    const { model, engine } = context;
    const indicator = useSlice(
        context,
        () => engine.get("drop-indicator"),
        "preview",
    );
    const height = useSlice(context, () => model.get("row-height"), "model");
    const at = indicator?.position;
    const element = useRender(
        "div",
        indicator ? rest : {},
        { indicator } as DropIndicatorState,
        {
            props: {
                "data-gantt-part": "drop-indicator",
                "data-drop-position": at,
                "data-task-id": indicator?.taskId,
                ...(indicator?.refused && { "data-refused": "" }),
                "aria-hidden": "true",
                children,
            },
            style: {
                position: "absolute",
                insetInline: 0,
                insetBlockStart:
                    ((indicator?.row ?? 0) + (at === "after" ? 1 : 0)) * height,
                blockSize: at === "inside" ? height : 0,
                pointerEvents: "none",
            },
        },
    );
    return usePortal(context, "rows", indicator ? element : null);
}
