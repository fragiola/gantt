// The previews (a drag's, a link's, a row's drop indicator) render through a `Teleport` into the
// layer they are positioned in: the rows' or the links' SVG. They are rendered once, anywhere
// inside the root, and show only while their gesture runs.
import { h, Teleport, type VNodeChild } from "vue";
import type { GanttContextValue, LayerName } from "../context";

/** @internal `content` teleported into a layer once it is mounted (nothing before, or without it) */
export function inLayer(
    context: GanttContextValue,
    name: LayerName,
    content: VNodeChild | null,
): VNodeChild {
    const layer = context.layers[name].value;
    return layer && content
        ? h(Teleport, { to: layer }, [content as never])
        : null;
}
