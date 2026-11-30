// `DropIndicator` (D22): where a dragged row would land, in the rows' layer (a `Teleport`): a line
// before or after the target row (`data-drop-position="before|after"`, no block size: give it a
// border), or over a summary it would go inside (`"inside"`, the row's block size). Rendered once
// inside the root, it shows only while a row is dragged; `data-refused` when the move is refused.
import type { DropIndicator as Indicator } from "@fragiola/gantt";
import { useSlice } from "../composables/use-gantt-value";
import { useGanttContext } from "../context";
import { inLayer } from "../utils/layer";
import { px, renderPart } from "../utils/part";
import {
    definePrimitive,
    type GanttComponent,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive";
import type { RenderSlot } from "../utils/render";

export interface DropIndicatorState {
    indicator: Indicator;
}

export type DropIndicatorProps = PrimitiveProps;

export interface DropIndicatorSlots extends RenderSlot<DropIndicatorState> {
    default?: SlotFunction<DropIndicatorState>;
}

/** The drop indicator of a row drag. */
export const DropIndicator: GanttComponent<
    DropIndicatorProps,
    DropIndicatorSlots
> = definePrimitive<DropIndicatorProps, DropIndicatorSlots>(
    "DropIndicator",
    ["as"],
    (props, context) => {
        const gantt = useGanttContext("DropIndicator");
        const indicator = useSlice(
            gantt,
            () => gantt.engine.get("drop-indicator"),
            "preview",
        );
        const height = useSlice(
            gantt,
            () => gantt.model.get("row-height"),
            "model",
        );
        return () => {
            const shown = indicator.value;
            if (!shown) return null;
            const at = shown.position;
            return inLayer(
                gantt,
                "rows",
                renderPart(
                    { tag: "div", as: props.as, context },
                    { indicator: shown },
                    {
                        "data-gantt-part": "drop-indicator",
                        "data-drop-position": at,
                        "data-task-id": shown.taskId,
                        ...(shown.refused && { "data-refused": "" }),
                        "aria-hidden": "true",
                        style: {
                            position: "absolute",
                            insetInline: "0px",
                            insetBlockStart: px(
                                (shown.row + (at === "after" ? 1 : 0)) *
                                    height.value,
                            ),
                            blockSize: px(at === "inside" ? height.value : 0),
                            pointerEvents: "none",
                        },
                    },
                ),
            );
        };
    },
);
