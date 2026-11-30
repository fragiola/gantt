// `DragPreview` (D14, D15): what a drag shows besides the bar that follows it, positioned over the
// candidate span in the rows' layer (a portal): a ghost, the candidate dates in a tooltip. Rendered
// once inside the root, it shows only while a bar is dragged or grabbed.
import type { DragPreview as Preview } from "@fragiola/gantt";
import type * as React from "react";
import { useGanttContext } from "../context";
import { useSlice } from "../hooks/use-gantt-value";
import { childrenOf, type PreviewChildren, usePortal } from "../utils/layer";
import { type DivPrimitiveProps, useRender } from "../utils/render";

export interface DragPreviewState {
    preview: Preview;
}

export interface DragPreviewProps
    extends Omit<DivPrimitiveProps<DragPreviewState>, "children"> {
    /** its content: nodes, or a function of the preview (its candidate `start` and `end`) */
    children?: PreviewChildren<DragPreviewState>;
}

/** The drag's preview: over the candidate span, while a drag runs (`data-refused` when refused). */
export function DragPreview(props: DragPreviewProps): React.ReactNode {
    const { children, ...rest } = props;
    const context = useGanttContext("DragPreview");
    const { model, engine } = context;
    const preview = useSlice(
        context,
        () => engine.get("drag-preview"),
        "preview",
    );
    // read again on every render too: a new preview renders this part
    const [row, height, list] = useSlice(
        context,
        () => [
            preview ? model.get("row-index-by", { taskId: preview.taskId }) : 0,
            model.get("row-height"),
            engine.get("viewport").list,
        ],
        "layout",
    ) as number[];
    const state = { preview } as DragPreviewState;
    const element = useRender("div", preview ? rest : {}, state, {
        props: {
            "data-gantt-part": "drag-preview",
            "data-task-id": preview?.taskId,
            "data-mode": preview?.mode,
            ...(preview?.refused && { "data-refused": "" }),
            ...(preview?.grabbed && { "data-grabbed": "" }),
            "aria-hidden": "true",
            children: preview && childrenOf(children, state),
        },
        style: {
            position: "absolute",
            insetBlockStart: (row as number) * (height as number),
            blockSize: height,
            insetInlineStart:
                (list as number) + (preview?.bar.inlineStart ?? 0),
            inlineSize: preview?.bar.width,
            pointerEvents: "none",
        },
    });
    return usePortal(context, "rows", preview ? element : null);
}
