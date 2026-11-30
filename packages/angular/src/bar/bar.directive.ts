// `*ganttBar` (D10, D13, D14): a task's bar in its timeline cell, at `inset-inline-start` with its
// `inline-size` (0 for a milestone: center your own mark on its start). Structural: a task without
// dates has no bar, so nothing is rendered for it (React's `Gantt.Bar` renders nothing). During a
// drag the dragged bar and its ancestors' bars follow the engine's preview, so a drag frame updates
// only them and their links; the model is changed once, by the drop.
import { computed, Directive, type DoCheck, type Signal } from "@angular/core";
import type {
    AnyTypes,
    DragPreview,
    GanttTypes,
    PreviewSpan,
} from "@fragiola/gantt";
import {
    bindPart,
    bindPartView,
    type GanttContext,
    ganttTasks,
    ganttValue,
    injectGanttContext,
    injectRowContext,
    type PartContext,
    type PartViews,
    px,
} from "@fragiola/gantt-angular/internal";
import { type TaskPartState, taskState } from "../rows/row.directive";

export type BarState<T extends GanttTypes = AnyTypes> = TaskPartState<T> & {
    /** its geometry: the preview's during a drag, else the model's */
    inlineStart: number;
    width: number;
    /** the progress shown (0–1): the preview's while dragging the progress handle */
    progress: number;
};

/** The context of the `ganttBar` template: its state (`let-bar`). */
export type BarContext = PartContext<BarState>;

/** @internal the drag preview, when it is the given task's or touches it */
export function previewOf(
    context: GanttContext,
    taskId: () => string,
): Signal<{
    span?: PreviewSpan | undefined;
    preview?: DragPreview | undefined;
}> {
    return ganttValue(
        context,
        () => {
            const preview = context.engine().get("drag-preview");
            if (!preview) return {};
            const id = taskId();
            if (preview.taskId === id) return { span: preview.bar, preview };
            return { span: preview.ancestors.find((a) => a.taskId === id) };
        },
        "bar",
        ganttTasks(taskId),
    );
}

/** @internal the progress shown: the preview's while its handle is dragged */
export const progressOf = (
    preview: DragPreview | undefined,
    progress: number | undefined,
): number =>
    preview?.mode === "progress" ? (preview.progress ?? 0) : (progress ?? 0);

/**
 * A task's bar: `<div *ganttBar="let bar">` in the `[ganttTimelineCell]`, with a `[ganttProgress]`
 * and the drag and linking handles inside; `bar` is its state (`[class]="styles.bar(bar)"`).
 */
@Directive({ selector: "ng-template[ganttBar]" })
export class GanttBarDirective implements DoCheck {
    static ngTemplateContextGuard(
        _directive: GanttBarDirective,
        _context: unknown,
    ): _context is BarContext {
        return true;
    }

    private readonly context = injectGanttContext("*ganttBar");
    private readonly row = injectRowContext("*ganttBar");
    private readonly bar = ganttValue(
        this.context,
        () =>
            this.context
                .model()
                .get("bar-by", { taskId: this.row.row().taskId }),
        "model",
    );
    private readonly attributes = ganttValue(
        this.context,
        () =>
            this.context
                .engine()
                .get("bar-attributes-by", { taskId: this.row.row().taskId }),
        "bar",
        ganttTasks(() => this.row.row().taskId),
    );
    private readonly live = previewOf(
        this.context,
        () => this.row.row().taskId,
    );
    private readonly at = computed(() => {
        const bar = this.bar();
        return bar && this.attributes() ? (this.live().span ?? bar) : null;
    });

    /** what it shows (`undefined` while the task has no bar) */
    readonly state: Signal<BarState | undefined> = computed(() => {
        const at = this.at();
        if (!at) return undefined;
        return {
            ...taskState(this.row, this.attributes()),
            inlineStart: at.inlineStart,
            width: at.width,
            progress: progressOf(this.live().preview, this.row.task().progress),
        };
    });

    private readonly views: PartViews;

    constructor() {
        this.views = bindPartView(this.state, (element, _context, injector) => {
            bindPart(
                element,
                () => this.attributes() ?? {},
                () => {
                    const at = this.at();
                    return at
                        ? {
                              position: "absolute",
                              insetInlineStart: px(at.inlineStart),
                              inlineSize: px(at.width),
                          }
                        : undefined;
                },
                injector,
            );
        });
    }

    /** its view is checked whenever the template it is in is (as an embedded view is) */
    ngDoCheck(): void {
        this.views.markForCheck();
    }
}
