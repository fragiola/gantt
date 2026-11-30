// `*ganttDragPreview` (D14, D15): what a drag shows besides the bar that follows it, positioned
// over the candidate span in the rows' layer (its view is moved there, React's portal): a ghost,
// the candidate dates in a tooltip. Declared once inside the root, it shows only while a bar is
// dragged or grabbed.
import { Directive, type DoCheck } from "@angular/core";
import type { DragPreview as Preview } from "@fragiola/gantt";
import {
    bindPart,
    bindPartView,
    ganttValue,
    injectGanttContext,
    type PartContext,
    type PartViews,
    px,
} from "@fragiola/gantt-angular/internal";

export interface DragPreviewState {
    preview: Preview;
}

/** The context of the `ganttDragPreview` template: its state (`let-preview`). */
export type DragPreviewContext = PartContext<DragPreviewState>;

/**
 * The drag's preview: `<div *ganttDragPreview="let preview">` anywhere in the `[ganttRoot]` (after
 * the `[ganttRows]`), over the candidate span while a drag runs (`data-refused` when refused);
 * `preview.preview.start` and `end` are the candidate dates.
 */
@Directive({ selector: "ng-template[ganttDragPreview]" })
export class GanttDragPreviewDirective implements DoCheck {
    static ngTemplateContextGuard(
        _directive: GanttDragPreviewDirective,
        _context: unknown,
    ): _context is DragPreviewContext {
        return true;
    }

    private readonly views: PartViews;

    constructor() {
        const context = injectGanttContext("*ganttDragPreview");
        const preview = ganttValue(
            context,
            () => context.engine().get("drag-preview"),
            "preview",
        );
        const place = ganttValue(
            context,
            () => {
                const shown = preview();
                const model = context.model();
                return [
                    shown
                        ? model.get("row-index-by", { taskId: shown.taskId })
                        : 0,
                    model.get("row-height"),
                    context.engine().get("viewport").list,
                ] as const;
            },
            "layout",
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
                            "data-gantt-part": "drag-preview",
                            "data-task-id": shown.taskId,
                            "data-mode": shown.mode,
                            "data-refused": shown.refused ? "" : undefined,
                            "data-grabbed": shown.grabbed ? "" : undefined,
                            "aria-hidden": "true",
                        };
                    },
                    () => {
                        const shown = preview();
                        if (!shown) return undefined;
                        const [row, height, list] = place();
                        return {
                            position: "absolute",
                            insetBlockStart: px((row ?? 0) * height),
                            blockSize: px(height),
                            insetInlineStart: px(list + shown.bar.inlineStart),
                            inlineSize: px(shown.bar.width),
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
