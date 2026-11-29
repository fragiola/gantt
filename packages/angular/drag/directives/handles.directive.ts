// `[ganttResizeHandle]` and `[ganttProgressHandle]` (D15): parts of a bar that `drag()` takes a
// press on. Place them yourself (at the bar's edges, at its progress). Hidden from assistive
// technology: the keyboard moves and resizes a grabbed bar (Space, then the arrows).
import { computed, Directive, input, type Signal } from "@angular/core";
import {
    bindAttributes,
    injectHost,
    injectRowContext,
} from "@fragiola/gantt-angular/internal";

export interface ResizeHandleState {
    /** the edge it moves */
    edge: "start" | "end";
}

/**
 * A handle that resizes its bar from one edge: `<div [ganttResizeHandle]="'end'">` in the
 * `*ganttBar` (`data-edge`). `#handle="ganttResizeHandle"` gives its `state()`.
 */
@Directive({ selector: "[ganttResizeHandle]", exportAs: "ganttResizeHandle" })
export class GanttResizeHandleDirective {
    /** the edge it moves: the task's `start` or its `end` */
    readonly ganttResizeHandle = input.required<"start" | "end">();

    /** what it shows */
    readonly state: Signal<ResizeHandleState> = computed(() => ({
        edge: this.ganttResizeHandle(),
    }));

    constructor() {
        injectRowContext("[ganttResizeHandle]");
        bindAttributes(injectHost(), () => ({
            "data-gantt-part": "resize-handle",
            "data-edge": this.ganttResizeHandle(),
            "aria-hidden": "true",
        }));
    }
}

/** A handle that sets its bar's progress: `<div ganttProgressHandle>` in the `*ganttBar`. */
@Directive({
    selector: "[ganttProgressHandle]",
    exportAs: "ganttProgressHandle",
})
export class GanttProgressHandleDirective {
    constructor() {
        injectRowContext("[ganttProgressHandle]");
        bindAttributes(injectHost(), () => ({
            "data-gantt-part": "progress-handle",
            "aria-hidden": "true",
        }));
    }
}
