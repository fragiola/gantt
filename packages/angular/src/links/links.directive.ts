// `[ganttLinks]` and `*ganttLink` (D10, D11, D13): one SVG layer over the rows, as wide as the
// time axis and as tall as the rows, holding the links whose rows meet the window (the core's
// interval index culls the rest). Paths are logical points: in a right-to-left page the engine
// mirrors the layer with its own structural `transform`, which Angular never sets.
import {
    computed,
    Directive,
    type EffectRef,
    type EmbeddedViewRef,
    effect,
    Injector,
    inject,
    input,
    type Signal,
    TemplateRef,
    untracked,
    ViewContainerRef,
} from "@angular/core";
import type { DragPreview, LogicalPoint } from "@fragiola/gantt";
import {
    beforeInputs,
    bindPart,
    flagsOf,
    ganttTasks,
    ganttValue,
    injectGanttContext,
    injectHost,
    onDestroy,
    type PartContext,
    px,
    type SignalContext,
    sameValue,
    signalContext,
} from "@fragiola/gantt-angular/internal";
import { bindCollection, injectParent } from "../utils/collection";

export interface LinksState {
    /** the visible links' count */
    linkCount: number;
}

/**
 * The links' layer: `<svg ganttLinks>`, hidden from assistive technology (the links are data the
 * app tells), with `<ng-template ganttLinksItem let-linkId>` inside, which renders one
 * `<svg:path *ganttLink="linkId">` per visible link; put your `<defs>` (an arrow marker) in it
 * too. `#links="ganttLinks"` gives its `state()`.
 */
@Directive({ selector: "[ganttLinks]", exportAs: "ganttLinks" })
export class GanttLinksDirective {
    private readonly context = injectGanttContext("[ganttLinks]");
    /** @internal the visible links' ids */
    readonly ids: Signal<readonly string[]> = ganttValue(
        this.context,
        () => this.context.engine().get("visible-links"),
        "window",
    );
    private readonly box = ganttValue(
        this.context,
        () => {
            const model = this.context.model();
            const view = this.context.engine().get("viewport");
            return [
                model.get("axis").width,
                model.get("rows").length * model.get("row-height"),
                view.header,
                view.list,
            ] as const;
        },
        "layout",
    );

    /** what it shows */
    readonly state: Signal<LinksState> = computed(() => ({
        linkCount: this.ids().length,
    }));

    constructor() {
        const host = injectHost();
        this.context.setLayer("links", host);
        onDestroy(() => this.context.setLayer("links", null));
        bindPart(
            host,
            () => {
                const [width, height] = this.box();
                return {
                    "data-gantt-part": "links",
                    "aria-hidden": "true",
                    width: String(width),
                    height: String(height),
                    viewBox: `0 0 ${width} ${height}`,
                };
            },
            () => {
                const [, , top, start] = this.box();
                return {
                    position: "absolute",
                    insetBlockStart: px(top),
                    insetInlineStart: px(start),
                    overflow: "visible",
                    pointerEvents: "none",
                };
            },
        );
    }
}

/** The context of the `ganttLinksItem` template: the link's id (`let-linkId`). */
export interface LinksItemContext {
    $implicit: string;
    linkId: string;
}

/**
 * The links (React's children function of `Gantt.Links`): `<ng-template ganttLinksItem
 * let-linkId>` inside the `[ganttLinks]`, rendered once per visible link.
 */
@Directive({ selector: "ng-template[ganttLinksItem]" })
export class GanttLinksItemDirective {
    static ngTemplateContextGuard(
        _directive: GanttLinksItemDirective,
        _context: unknown,
    ): _context is LinksItemContext {
        return true;
    }

    private readonly links = injectParent(
        GanttLinksDirective,
        "ganttLinksItem",
        "[ganttLinks]",
    );
    constructor() {
        bindCollection(() =>
            this.links.ids().map((linkId) => ({
                key: linkId,
                context: { $implicit: linkId, linkId },
            })),
        );
    }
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

/** @internal the `d` of a polyline through logical points */
export const pathOf = (points: readonly LogicalPoint[]): string =>
    points.map((p, i) => `${i ? "L" : "M"}${p.inline} ${p.block}`).join("");

/** The context of `*ganttLink`'s template: the link's state (`let link`). */
export type LinkContext = PartContext<LinkState>;

/**
 * A link's path: `<svg:path *ganttLink="linkId; let link">` in `<ng-template ganttLinksItem>`,
 * nothing while the link has no path (React's and Vue's `Link` render nothing then); `link` is
 * its state. Style its stroke and its marker yourself. Its view is made in place, in the link's
 * view of `ganttLinksItem` (a root view of its own): a change of the link checks that view only.
 */
@Directive({ selector: "ng-template[ganttLink]" })
export class GanttLinkDirective {
    static ngTemplateContextGuard(
        _directive: GanttLinkDirective,
        _context: unknown,
    ): _context is LinkContext {
        return true;
    }

    /** the link's id (`let-linkId` of `ganttLinksItem`) */
    readonly ganttLink = input.required<string>();

    private readonly context = injectGanttContext("*ganttLink");
    private readonly linkId = computed(() =>
        beforeInputs(undefined, this.ganttLink),
    );
    private readonly path = ganttValue(
        this.context,
        () => {
            const linkId = this.linkId();
            return linkId === undefined
                ? undefined
                : this.context.model().get("link-path-by", { linkId });
        },
        "model",
    );
    private readonly live = ganttValue(
        this.context,
        () =>
            (
                this.context.engine().get("drag-preview") as
                    | DragPreview
                    | undefined
            )?.links.find((l) => l.linkId === this.linkId())?.points,
        "link",
        ganttTasks(
            () => this.link()?.fromTaskId ?? "",
            () => this.link()?.toTaskId ?? "",
        ),
    );
    private readonly attributes = ganttValue(
        this.context,
        () => {
            const linkId = this.linkId();
            return linkId === undefined
                ? undefined
                : this.context.model().get("link-attributes-by", { linkId });
        },
        "model",
    );
    private readonly link = ganttValue(
        this.context,
        () => {
            const linkId = this.linkId();
            return linkId === undefined
                ? undefined
                : this.context.model().get("link-by", { id: linkId });
        },
        "model",
    );
    private readonly points = computed(() =>
        this.link() ? (this.live() ?? this.path()?.points) : undefined,
    );

    /** what it shows (`undefined` while the link has no path), the same object while equal */
    readonly state: Signal<LinkState | undefined> = computed(
        () => {
            const link = this.link();
            if (!this.points() || !link) return undefined;
            return {
                linkId: link.id,
                fromTaskId: link.fromTaskId,
                toTaskId: link.toTaskId,
                type: link.type,
                ...flagsOf(this.attributes()),
                ...(this.live() && { dragging: true }),
            };
        },
        { equal: sameValue },
    );

    constructor() {
        const container = inject(ViewContainerRef);
        const template = inject<TemplateRef<LinkContext>>(TemplateRef);
        const parent = inject(Injector);
        let shown:
            | {
                  view: EmbeddedViewRef<SignalContext<LinkContext>>;
                  fields: SignalContext<LinkContext> & LinkContext;
                  bound: EffectRef | undefined;
              }
            | undefined;
        const hide = () => {
            shown?.bound?.destroy();
            shown?.view.destroy();
            shown = undefined;
        };
        effect(() => {
            const state = this.state();
            untracked(() => {
                if (!state) return hide();
                if (shown) return shown.fields.update({ $implicit: state });
                const fields = signalContext<LinkContext>({ $implicit: state });
                const view = container.createEmbeddedView(
                    template as unknown as TemplateRef<
                        SignalContext<LinkContext>
                    >,
                    fields,
                );
                shown = { view, fields, bound: undefined };
                const element = (view.rootNodes as Node[]).find(
                    (node): node is HTMLElement => node.nodeType === 1,
                );
                if (!element) return;
                // its effect is the view's: no injector is made per link
                shown.bound = bindPart(
                    element,
                    () => {
                        const points = this.points();
                        return points
                            ? { ...this.attributes(), d: pathOf(points) }
                            : {};
                    },
                    // a link is hit-tested: the layer itself is not
                    () =>
                        this.points() ? { pointerEvents: "auto" } : undefined,
                    parent,
                );
            });
        });
        onDestroy(hide);
    }
}
