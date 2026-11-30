// `LinkPreview` (D16): the link being drawn, a `path` in the links' SVG (a portal), from its task's
// end to the pointer or to the target's end. Rendered once inside the root (with a `Gantt.Links`),
// it shows only while linking; `data-refused` when `model.can("link.add")` refuses the target.
import type { LinkPreview as Preview } from "@fragiola/gantt";
import type * as React from "react";
import { useGanttContext } from "../context";
import { useSlice } from "../hooks/use-gantt-value";
import { pathOf } from "../links/links";
import { usePortal } from "../utils/layer";
import { type SvgPrimitiveProps, useRender } from "../utils/render";

export interface LinkPreviewState {
    preview: Preview;
}

export type LinkPreviewProps = SvgPrimitiveProps<LinkPreviewState>;

/** The link being drawn (style its stroke yourself). */
export function LinkPreview(props: LinkPreviewProps): React.ReactNode {
    const context = useGanttContext("LinkPreview");
    const preview = useSlice(
        context,
        () => context.engine.get("link-preview"),
        "preview",
    );
    const element = useRender(
        "path",
        preview ? props : {},
        { preview } as LinkPreviewState,
        {
            props: {
                "data-gantt-part": "link-preview",
                "data-task-id": preview?.fromTaskId,
                ...(preview?.refused && { "data-refused": "" }),
                d: preview && pathOf(preview.points),
            },
            style: { pointerEvents: "none" },
        },
    );
    return usePortal(context, "links", preview ? element : null);
}
