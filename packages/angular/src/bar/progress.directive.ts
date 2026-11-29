// `[ganttProgress]`: a bar's progress, as an inline size of its percentage (the preview's while
// dragging the progress handle). Hidden from assistive technology: give the row or the bar's cell
// the progress as text if your app shows it.
import { computed, Directive, type Signal } from "@angular/core";
import {
    bindPart,
    injectGanttContext,
    injectHost,
    injectRowContext,
} from "@fragiola/gantt-angular/internal";
import { previewOf, progressOf } from "./bar.directive";

export interface ProgressState {
    /** 0–1 */
    progress: number;
}

/** The bar's progress: `<div ganttProgress>` in the `*ganttBar`. `#progress="ganttProgress"` gives its `state()`. */
@Directive({ selector: "[ganttProgress]", exportAs: "ganttProgress" })
export class GanttProgressDirective {
    private readonly context = injectGanttContext("[ganttProgress]");
    private readonly row = injectRowContext("[ganttProgress]");
    private readonly live = previewOf(
        this.context,
        () => this.row.row().taskId,
    );

    /** what it shows */
    readonly state: Signal<ProgressState> = computed(() => ({
        progress: progressOf(this.live().preview, this.row.task().progress),
    }));

    constructor() {
        bindPart(
            injectHost(),
            () => ({ "data-gantt-part": "progress", "aria-hidden": "true" }),
            () => ({ inlineSize: `${this.state().progress * 100}%` }),
        );
    }
}
