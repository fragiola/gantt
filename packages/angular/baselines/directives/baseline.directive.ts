// `*ganttBaseline` (D21): a task's baseline in its timeline cell (a sibling of its `*ganttBar`), at
// the baseline's `inset-inline-start` and `inline-size`. Structural: nothing for a task without a
// baseline.
import { Directive, type DoCheck } from "@angular/core";
import {
    bindPart,
    bindPartView,
    ganttValue,
    injectGanttContext,
    injectRowContext,
    type PartContext,
    type PartViews,
    px,
} from "@fragiola/gantt-angular/internal";

export interface BaselineState {
    /** the baseline's geometry in the timeline cell */
    inlineStart: number;
    width: number;
}

/** The context of the `ganttBaseline` template: its state (`let-baseline`). */
export type BaselineContext = PartContext<BaselineState>;

/** A task's baseline: `<div *ganttBaseline>` in the `[ganttTimelineCell]`. */
@Directive({ selector: "ng-template[ganttBaseline]" })
export class GanttBaselineDirective implements DoCheck {
    static ngTemplateContextGuard(
        _directive: GanttBaselineDirective,
        _context: unknown,
    ): _context is BaselineContext {
        return true;
    }

    private readonly views: PartViews;

    constructor() {
        const context = injectGanttContext("*ganttBaseline");
        const row = injectRowContext("*ganttBaseline");
        const bar = ganttValue(
            context,
            () =>
                context
                    .model()
                    .get("baseline-bar-by", { taskId: row.row().taskId }),
            "model",
        );
        const state = ganttValue(
            context,
            () => {
                const at = bar();
                return at
                    ? { inlineStart: at.inlineStart, width: at.width }
                    : undefined;
            },
            "model",
        );
        this.views = bindPartView(state, (element, _view, injector) =>
            bindPart(
                element,
                () => ({
                    "data-gantt-part": "baseline",
                    "data-task-id": row.row().taskId,
                    "aria-hidden": "true",
                }),
                () => {
                    const at = bar();
                    return at
                        ? {
                              position: "absolute",
                              insetInlineStart: px(at.inlineStart),
                              inlineSize: px(at.width),
                          }
                        : undefined;
                },
                injector,
            ),
        );
    }

    /** its view is checked whenever the template it is in is (as an embedded view is) */
    ngDoCheck(): void {
        this.views.markForCheck();
    }
}
