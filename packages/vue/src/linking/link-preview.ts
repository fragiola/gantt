// `LinkPreview` (D16): the link being drawn, a `path` in the links' SVG (a `Teleport`), from its
// task's end to the pointer or to the target's end. Rendered once inside the root (with a
// `Gantt.Links`), it shows only while linking; `data-refused` when `model.can("link.add")` refuses
// the target.
import type { LinkPreview as Preview } from "@fragiola/gantt";
import { useSlice } from "../composables/use-gantt-value";
import { useGanttContext } from "../context";
import { pathOf } from "../links/links";
import { inLayer } from "../utils/layer";
import { renderPart } from "../utils/part";
import {
    definePrimitive,
    type GanttComponent,
    type PrimitiveProps,
} from "../utils/primitive";
import type { RenderSlot } from "../utils/render";

export interface LinkPreviewState {
    preview: Preview;
}

export type LinkPreviewProps = PrimitiveProps;

export type LinkPreviewSlots = RenderSlot<LinkPreviewState>;

/** The link being drawn (style its stroke yourself). */
export const LinkPreview: GanttComponent<LinkPreviewProps, LinkPreviewSlots> =
    definePrimitive<LinkPreviewProps, LinkPreviewSlots>(
        "LinkPreview",
        ["as"],
        (props, context) => {
            const gantt = useGanttContext("LinkPreview");
            const preview = useSlice(
                gantt,
                () => gantt.engine.get("link-preview"),
                "preview",
            );
            return () => {
                const shown = preview.value;
                if (!shown) return null;
                return inLayer(
                    gantt,
                    "links",
                    renderPart(
                        {
                            tag: "path",
                            as: props.as,
                            context,
                            children: () => null,
                        },
                        { preview: shown },
                        {
                            "data-gantt-part": "link-preview",
                            "data-task-id": shown.fromTaskId,
                            ...(shown.refused && { "data-refused": "" }),
                            d: pathOf(shown.points),
                            style: { pointerEvents: "none" },
                        },
                    ),
                );
            };
        },
    );
