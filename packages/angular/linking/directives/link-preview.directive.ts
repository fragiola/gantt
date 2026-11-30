// `*ganttLinkPreview` (D16): the link being drawn, a `path` moved into the links' SVG, from its
// task's end to the pointer or to the target's end. Declared once inside the root (with a
// `[ganttLinks]`), it shows only while linking; `data-refused` when `model.can("link.add")` refuses
// the target.
import { Directive, type DoCheck } from "@angular/core";
import type { LinkPreview as Preview } from "@fragiola/gantt";
import {
    bindPart,
    bindPartView,
    ganttValue,
    injectGanttContext,
    type PartContext,
    type PartViews,
} from "@fragiola/gantt-angular/internal";

export interface LinkPreviewState {
    preview: Preview;
}

/** The context of the `ganttLinkPreview` template: its state (`let-preview`). */
export type LinkPreviewContext = PartContext<LinkPreviewState>;

/** A path's `d` through logical points (the links layer's, `[ganttLink]`'s). */
const pathOf = (points: Preview["points"]): string =>
    points.map((p, i) => `${i ? "L" : "M"}${p.inline} ${p.block}`).join("");

/**
 * The link being drawn: `<svg:path *ganttLinkPreview></svg:path>` anywhere in the `[ganttRoot]`
 * (the `svg:` prefix: it is made outside the SVG). Style its stroke yourself.
 */
@Directive({ selector: "ng-template[ganttLinkPreview]" })
export class GanttLinkPreviewDirective implements DoCheck {
    static ngTemplateContextGuard(
        _directive: GanttLinkPreviewDirective,
        _context: unknown,
    ): _context is LinkPreviewContext {
        return true;
    }

    private readonly views: PartViews;

    constructor() {
        const context = injectGanttContext("*ganttLinkPreview");
        const preview = ganttValue(
            context,
            () => context.engine().get("link-preview"),
            "preview",
        );
        const state = ganttValue(
            context,
            () => {
                const shown = preview();
                return shown ? { preview: shown } : undefined;
            },
            "model",
        );
        this.views = bindPartView(
            state,
            (element, _view, injector) =>
                bindPart(
                    element,
                    () => {
                        const shown = preview();
                        if (!shown) return {};
                        return {
                            "data-gantt-part": "link-preview",
                            "data-task-id": shown.fromTaskId,
                            "data-refused": shown.refused ? "" : undefined,
                            d: pathOf(shown.points),
                        };
                    },
                    () => ({ pointerEvents: "none" }),
                    injector,
                ),
            () => context.layers.links(),
        );
    }

    /** its view is checked whenever the template it is in is (as an embedded view is) */
    ngDoCheck(): void {
        this.views.markForCheck();
    }
}
