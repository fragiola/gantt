// `[ganttToggle]`: expands or collapses its row's summary by pointer. Hidden from assistive
// technology and never focused: the keyboard expands and collapses from the row's cells (Right and
// Left, D12), and the row's `aria-expanded` tells the state.
import { computed, Directive, type Signal } from "@angular/core";
import {
    bindAttributes,
    ganttValue,
    injectGanttContext,
    injectHost,
    injectRowContext,
} from "@fragiola/gantt-angular/internal";

export interface ToggleState {
    /** the row is a summary with children */
    expandable: boolean;
    expanded: boolean;
}

/**
 * A row's expand toggle: `<span ganttToggle>` in a `[ganttCell]` (on a row that cannot expand it
 * does nothing; `data-disabled`). `#toggle="ganttToggle"` gives its `state()`.
 */
@Directive({
    selector: "[ganttToggle]",
    exportAs: "ganttToggle",
    host: { "(click)": "toggle()" },
})
export class GanttToggleDirective {
    private readonly context = injectGanttContext("[ganttToggle]");
    private readonly row = injectRowContext("[ganttToggle]");
    private readonly expanded = ganttValue(
        this.context,
        () =>
            this.context
                .model()
                .is("task-expanded", { taskId: this.row.row().taskId }),
        "model",
    );

    /** what it shows */
    readonly state: Signal<ToggleState> = computed(() => ({
        expandable: this.row.row().expandable,
        expanded: this.expanded(),
    }));

    constructor() {
        bindAttributes(injectHost(), () => {
            const { expandable, expanded } = this.state();
            return {
                "data-gantt-part": "toggle",
                "aria-hidden": "true",
                "data-disabled": expandable ? undefined : "",
                "data-expanded": expandable && expanded ? "" : undefined,
            };
        });
    }

    /** @internal expands or collapses the row */
    toggle(): void {
        const { taskId, expandable } = this.row.row();
        if (!expandable) return;
        this.context.model().run("task.set-expanded", {
            taskId,
            expanded: !this.expanded(),
        });
    }
}
