// `*ganttDropIndicator` (D22): where a dragged row would land, in the rows' layer (its view is
// moved there): a line before or after the target row (`data-drop-position="before|after"`, no
// block size: give it a border), or over a summary it would go inside (`"inside"`, the row's block
// size). Declared once inside the root, it shows only while a row is dragged; `data-refused` when
// the move is refused.
import { Directive, type DoCheck } from "@angular/core";
import type { DropIndicator as Indicator } from "@fragiola/gantt";
import {
    bindPart,
    bindPartView,
    ganttValue,
    injectGanttContext,
    type PartContext,
    type PartViews,
    px,
} from "@fragiola/gantt-angular/internal";

export interface DropIndicatorState {
    indicator: Indicator;
}

/** The context of the `ganttDropIndicator` template: its state (`let-drop`). */
export type DropIndicatorContext = PartContext<DropIndicatorState>;

/** The drop indicator of a row drag: `<div *ganttDropIndicator>` anywhere in the `[ganttRoot]`. */
@Directive({ selector: "ng-template[ganttDropIndicator]" })
export class GanttDropIndicatorDirective implements DoCheck {
    static ngTemplateContextGuard(
        _directive: GanttDropIndicatorDirective,
        _context: unknown,
    ): _context is DropIndicatorContext {
        return true;
    }

    private readonly views: PartViews;

    constructor() {
        const context = injectGanttContext("*ganttDropIndicator");
        const indicator = ganttValue(
            context,
            () => context.engine().get("drop-indicator"),
            "preview",
        );
        const height = ganttValue(
            context,
            () => context.model().get("row-height"),
            "model",
        );
        const state = ganttValue(
            context,
            () => {
                const shown = indicator();
                return shown ? { indicator: shown } : undefined;
            },
            "model",
        );
        this.views = bindPartView(
            state,
            (element, _view, injector) =>
                bindPart(
                    element,
                    () => {
                        const shown = indicator();
                        if (!shown) return {};
                        return {
                            "data-gantt-part": "drop-indicator",
                            "data-drop-position": shown.position,
                            "data-task-id": shown.taskId,
                            "data-refused": shown.refused ? "" : undefined,
                            "aria-hidden": "true",
                        };
                    },
                    () => {
                        const shown = indicator();
                        if (!shown) return undefined;
                        const at = shown.position;
                        return {
                            position: "absolute",
                            insetInline: "0px",
                            insetBlockStart: px(
                                (shown.row + (at === "after" ? 1 : 0)) *
                                    height(),
                            ),
                            blockSize: px(at === "inside" ? height() : 0),
                            pointerEvents: "none",
                        };
                    },
                    injector,
                ),
            () => context.layers.rows(),
        );
    }

    /** its view is checked whenever the template it is in is (as an embedded view is) */
    ngDoCheck(): void {
        this.views.markForCheck();
    }
}
