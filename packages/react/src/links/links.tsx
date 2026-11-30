// `Gantt.Links` and `Gantt.Link` (D10, D11, D13): one SVG layer over the rows, as wide as the time
// axis and as tall as the rows, holding the links whose rows meet the window (the core's interval
// index culls the rest). Paths are logical points: in a right-to-left page the engine mirrors the
// layer with its own structural `transform`, which React never sets (it never reconciles what the
// engine writes).
import type { DragPreview } from "@fragiola/gantt";
import * as React from "react";
import { useGanttContext } from "../context";
import {
    flagsOf,
    reactAttributes,
    useSlice,
    useTasks,
} from "../hooks/use-gantt-value";
import { MemoCall } from "../utils/memo-call";
import {
    type PartElement,
    type SvgPrimitiveProps,
    useRender,
} from "../utils/render";

export interface LinksState {
    /** the visible links' count */
    linkCount: number;
}

export interface LinksProps extends SvgPrimitiveProps<LinksState> {
    /**
     * renders one link by its id (a `Gantt.Link`). Pass a stable function for the fewest
     * re-renders. Add `<defs>` (an arrow marker) through `render`
     */
    children: (linkId: string) => React.ReactNode;
}

/** The links' layer: an `svg`, hidden from assistive technology (the links are data the app tells). */
export function Links(props: LinksProps): React.ReactElement {
    const { children, ...rest } = props;
    const context = useGanttContext("Links");
    const { model, engine, store } = context;
    const ids = useSlice(context, () => engine.get("visible-links"), "window");
    const box = useSlice(
        context,
        () => {
            const view = engine.get("viewport");
            return [
                model.get("axis").width,
                model.get("rows").length * model.get("row-height"),
                view.header,
                view.list,
            ];
        },
        "layout",
    );
    const [width, height, top, start] = box as number[];
    const layer = React.useCallback(
        (element: Element | null) => store.setLayer("links", element),
        [store],
    );
    return useRender(
        "svg",
        rest,
        { linkCount: ids.length },
        {
            props: {
                "data-gantt-part": "links",
                "aria-hidden": "true",
                width,
                height,
                viewBox: `0 0 ${width} ${height}`,
                children: ids.map((id) => (
                    <MemoCall key={id} render={children} args={[id]} />
                )),
            },
            style: {
                position: "absolute",
                insetBlockStart: top,
                insetInlineStart: start,
                overflow: "visible",
                pointerEvents: "none",
            },
            ref: layer,
        },
    );
}

export interface LinkState {
    linkId: string;
    fromTaskId: string;
    toTaskId: string;
    type: string;
    /** the path's points follow a drag's preview */
    dragging?: boolean;
    critical?: boolean;
    selected?: boolean;
}

export interface LinkProps extends SvgPrimitiveProps<LinkState> {
    linkId: string;
    children?: React.ReactNode;
}

/** The `d` of a polyline through logical points. */
export const pathOf = (
    points: readonly { inline: number; block: number }[],
): string =>
    points.map((p, i) => `${i ? "L" : "M"}${p.inline} ${p.block}`).join("");

/** A link's part hook: its state (`undefined` when it has no path) and its element's props. */
export function useLink(
    linkId: string,
): { state: LinkState; part: PartElement } | undefined {
    const context = useGanttContext("Link");
    const { model, engine } = context;
    const link = useSlice(
        context,
        () => model.get("link-by", { id: linkId }),
        "model",
    );
    const path = useSlice(
        context,
        () => model.get("link-path-by", { linkId }),
        "model",
    );
    const live = useSlice(
        context,
        () =>
            (engine.get("drag-preview") as DragPreview | undefined)?.links.find(
                (l) => l.linkId === linkId,
            )?.points,
        "link",
        useTasks(link?.fromTaskId ?? "", link?.toTaskId ?? ""),
    );
    const attributes = useSlice(
        context,
        () => model.get("link-attributes-by", { linkId }),
        "model",
    );
    const points = live ?? path?.points;
    if (!points || !link) return undefined;
    return {
        state: {
            linkId,
            fromTaskId: link.fromTaskId,
            toTaskId: link.toTaskId,
            type: link.type,
            ...flagsOf(attributes),
            ...(live && { dragging: true }),
        },
        part: {
            props: { ...reactAttributes(attributes), d: pathOf(points) },
            // a link is hit-tested: the layer itself is not
            style: { pointerEvents: "auto" },
        },
    };
}

/** A link's path (a `path` element, inside `Gantt.Links`). Style its stroke and its marker yourself. */
export function Link(props: LinkProps): React.ReactElement | null {
    const { linkId, children, ...rest } = props;
    const link = useLink(linkId);
    const element = useRender(
        "path",
        link ? rest : {},
        link?.state as LinkState,
        {
            ...link?.part,
            props: { ...link?.part.props, children },
        },
    );
    return link ? element : null;
}
