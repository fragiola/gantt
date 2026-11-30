// The previews (a drag's, a link's, a row's drop indicator) render through a portal into the layer
// they are positioned in: the rows' or the links' SVG. They are rendered once, anywhere inside the
// root, and show only while their gesture runs.
import type * as React from "react";
import { createPortal } from "react-dom";
import type { GanttContextValue } from "../context";
import { useSlice } from "../hooks/use-gantt-value";
import type { LayerName } from "../store/gantt-store";

/** @internal `element` portalled into a layer once it is mounted (nothing before, or without it) */
export function usePortal(
    context: GanttContextValue,
    name: LayerName,
    element: React.ReactElement | null,
): React.ReactPortal | null {
    const layer = useSlice(context, () => context.store.layer(name), "preview");
    return layer && element ? createPortal(element, layer) : null;
}

/** A preview's children: nodes, or a function of its state. */
export type PreviewChildren<S> =
    | React.ReactNode
    | ((state: S) => React.ReactNode);

/** @internal the nodes of a preview's children */
export const childrenOf = <S,>(children: PreviewChildren<S>, state: S) =>
    typeof children === "function" ? children(state) : children;
