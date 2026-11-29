// `[ganttLinkHandle]` (D16): a bar's part that `linking()` takes a press on, to draw a link from
// that end of the task. Place it yourself; hidden from assistive technology (Enter on a focused
// timeline cell starts linking by keyboard).
import { computed, Directive, input, type Signal } from "@angular/core";
import {
    bindAttributes,
    injectHost,
    injectRowContext,
} from "@fragiola/gantt-angular/internal";

export interface LinkHandleState {
    /** the task's end the link leaves from (or arrives at) */
    end: "start" | "finish";
}

/**
 * A handle that starts a link from its bar's start or finish: `<div [ganttLinkHandle]="'finish'">`
 * in the `*ganttBar` (`data-end`). `#handle="ganttLinkHandle"` gives its `state()`.
 */
@Directive({ selector: "[ganttLinkHandle]", exportAs: "ganttLinkHandle" })
export class GanttLinkHandleDirective {
    /** the task's end: `start` or `finish` */
    readonly ganttLinkHandle = input.required<"start" | "finish">();

    /** what it shows */
    readonly state: Signal<LinkHandleState> = computed(() => ({
        end: this.ganttLinkHandle(),
    }));

    constructor() {
        injectRowContext("[ganttLinkHandle]");
        bindAttributes(injectHost(), () => ({
            "data-gantt-part": "link-handle",
            "data-end": this.ganttLinkHandle(),
            "aria-hidden": "true",
        }));
    }
}
