// `DragPreview` (D14, D15): what a drag shows besides the bar that follows it, positioned over the
// candidate span in the rows' layer (a `Teleport`): a ghost, the candidate dates in a tooltip.
// Rendered once inside the root, it shows only while a bar is dragged or grabbed.
import type { DragPreview as Preview } from "@fragiola/gantt";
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

export interface DragPreviewState {
    preview: Preview;
}

export type DragPreviewProps = PrimitiveProps;

export interface DragPreviewSlots extends RenderSlot<DragPreviewState> {
    /** its content, with the preview (its candidate `start` and `end`) */
    default?: SlotFunction<DragPreviewState>;
}

/** The drag's preview: over the candidate span, while a drag runs (`data-refused` when refused). */
export const DragPreview: GanttComponent<DragPreviewProps, DragPreviewSlots> =
    definePrimitive<DragPreviewProps, DragPreviewSlots>(
        "DragPreview",
        ["as"],
        (props, context) => {
            const gantt = useGanttContext("DragPreview");
            const { model, engine } = gantt;
            const preview = useSlice(
                gantt,
                () => engine.get("drag-preview"),
                "preview",
            );
            const place = useSlice(
                gantt,
                () => [
                    preview.value
                        ? model.get("row-index-by", {
                              taskId: preview.value.taskId,
                          })
                        : 0,
                    model.get("row-height"),
                    engine.get("viewport").list,
                ],
                "layout",
            );
            return () => {
                const shown = preview.value;
                if (!shown) return null;
                const [row, height, list] = place.value as number[];
                return inLayer(
                    gantt,
                    "rows",
                    renderPart(
                        { tag: "div", as: props.as, context },
                        { preview: shown },
                        {
                            "data-gantt-part": "drag-preview",
                            "data-task-id": shown.taskId,
                            "data-mode": shown.mode,
                            ...(shown.refused && { "data-refused": "" }),
                            ...(shown.grabbed && { "data-grabbed": "" }),
                            "aria-hidden": "true",
                            style: {
                                position: "absolute",
                                insetBlockStart: px(
                                    (row as number) * (height as number),
                                ),
                                blockSize: px(height),
                                insetInlineStart: px(
                                    (list as number) + shown.bar.inlineStart,
                                ),
                                inlineSize: px(shown.bar.width),
                                pointerEvents: "none",
                            },
                        },
                    ),
                );
            };
        },
    );
