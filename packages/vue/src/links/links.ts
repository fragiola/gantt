// `Gantt.Links` and `Gantt.Link` (D10, D11, D13): one SVG layer over the rows, as wide as the time
// axis and as tall as the rows, holding the links whose rows meet the window (the core's interval
// index culls the rest). Paths are logical points: in a right-to-left page the engine mirrors the
// layer with its own structural `transform`, which Vue never sets (it never patches what the
// engine writes).
import type { DragPreview, LogicalPoint } from "@fragiola/gantt";
import { type ComputedRef, computed, h } from "vue";
import { flagsOf, useSlice, useTasks } from "../composables/use-gantt-value";
import { useGanttContext } from "../context";
import { MemoCall, memoSlot, type ScopeNames } from "../utils/memo-call";
import { type PartElementProps, px, renderPart } from "../utils/part";
import {
    definePrimitive,
    type GanttComponent,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive";
import { elementRef, type RenderSlot } from "../utils/render";

export interface LinksState {
    /** the visible links' count */
    linkCount: number;
}

export type LinksProps = PrimitiveProps;

export interface LinksSlots extends RenderSlot<LinksState> {
    /**
     * renders one link by its id (a `Gantt.Link`): `v-slot="{ linkId }"`. Add `<defs>` (an arrow
     * marker) through `#render`
     */
    default?: SlotFunction<{ linkId: string }>;
}

const NAMES: ScopeNames = ["linkId"];

/** The links' layer: an `svg`, hidden from assistive technology (the links are data the app tells). */
export const Links: GanttComponent<LinksProps, LinksSlots> = definePrimitive<
    LinksProps,
    LinksSlots
>("Links", ["as"], (props, context) => {
    const gantt = useGanttContext("Links");
    const { model, engine, layers } = gantt;
    const ids = useSlice(gantt, () => engine.get("visible-links"), "window");
    const box = useSlice(
        gantt,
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
    const render = memoSlot(context.slots);
    const ref = elementRef((element) => {
        layers.links.value = element;
        return () => {
            layers.links.value = null;
        };
    });
    return () => {
        const [width, height, top, start] = box.value as number[];
        const slot = render();
        return renderPart(
            {
                tag: "svg",
                as: props.as,
                context,
                ref,
                children: () =>
                    ids.value.map((id) =>
                        h(MemoCall, {
                            key: id,
                            render: slot,
                            names: NAMES,
                            a: id,
                        }),
                    ),
            },
            { linkCount: ids.value.length },
            {
                "data-gantt-part": "links",
                "aria-hidden": "true",
                width,
                height,
                viewBox: `0 0 ${width} ${height}`,
                style: {
                    position: "absolute",
                    insetBlockStart: px(top),
                    insetInlineStart: px(start),
                    overflow: "visible",
                    pointerEvents: "none",
                },
            },
        );
    };
});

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

export interface LinkProps extends PrimitiveProps {
    linkId: string;
}

export interface LinkSlots extends RenderSlot<LinkState> {
    default?: SlotFunction<LinkState>;
}

/** @internal the `d` of a polyline through logical points */
export const pathOf = (points: readonly LogicalPoint[]): string =>
    points.map((p, i) => `${i ? "L" : "M"}${p.inline} ${p.block}`).join("");

/** A link's part composable: its state and its element's props, `undefined` when it has no path. */
export function useLink(linkId: () => string): {
    state: ComputedRef<LinkState | undefined>;
    props: ComputedRef<PartElementProps | undefined>;
} {
    const context = useGanttContext("Link");
    const { model, engine } = context;
    const link = useSlice(
        context,
        () => model.get("link-by", { id: linkId() }),
        "model",
    );
    const path = useSlice(
        context,
        () => model.get("link-path-by", { linkId: linkId() }),
        "model",
    );
    const live = useSlice(
        context,
        () =>
            (engine.get("drag-preview") as DragPreview | undefined)?.links.find(
                (l) => l.linkId === linkId(),
            )?.points,
        "link",
        useTasks(
            () => link.value?.fromTaskId ?? "",
            () => link.value?.toTaskId ?? "",
        ),
    );
    const attributes = useSlice(
        context,
        () => model.get("link-attributes-by", { linkId: linkId() }),
        "model",
    );
    const points = computed(() =>
        link.value ? (live.value ?? path.value?.points) : undefined,
    );
    return {
        state: computed(() =>
            points.value && link.value
                ? {
                      linkId: linkId(),
                      fromTaskId: link.value.fromTaskId,
                      toTaskId: link.value.toTaskId,
                      type: link.value.type,
                      ...flagsOf(attributes.value),
                      ...(live.value && { dragging: true }),
                  }
                : undefined,
        ),
        props: computed(() =>
            points.value
                ? {
                      ...attributes.value,
                      d: pathOf(points.value),
                      // a link is hit-tested: the layer itself is not
                      style: { pointerEvents: "auto" },
                  }
                : undefined,
        ),
    };
}

/** A link's path (a `path` element, inside `Gantt.Links`). Style its stroke and its marker yourself. */
export const Link: GanttComponent<LinkProps, LinkSlots> = definePrimitive<
    LinkProps,
    LinkSlots
>("Link", ["linkId", "as"], (props, context) => {
    const { state, props: part } = useLink(() => props.linkId);
    return () =>
        state.value && part.value
            ? renderPart(
                  { tag: "path", as: props.as, context },
                  state.value,
                  part.value,
              )
            : null;
});
