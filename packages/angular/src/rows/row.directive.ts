// `[ganttRow]` (D12, D24): one visible task's `role="row"`, holding its list cells and its
// timeline cell, placed at its index. Its attributes are the engine's record (ARIA, `data-*`, the
// features' state), the same object while they do not change.
import { computed, Directive, type Signal } from "@angular/core";
import type { AnyTypes, GanttTask, GanttTypes } from "@fragiola/gantt";
import {
    bindPart,
    flagsOf,
    type GanttContext,
    ganttTasks,
    ganttValue,
    injectGanttContext,
    injectHost,
    injectRowContext,
    px,
    type RowContext,
} from "@fragiola/gantt-angular/internal";

/** The state of a row, a cell or a bar: its task and its boolean attributes. */
export interface TaskPartState<T extends GanttTypes = AnyTypes> {
    task: GanttTask<T>;
    /** its index among the visible rows */
    index: number;
    /** its depth, 1 at the root */
    level: number;
    expanded?: boolean;
    summary?: boolean;
    milestone?: boolean;
    selected?: boolean;
    focused?: boolean;
    readonly?: boolean;
    critical?: boolean;
    dragging?: boolean;
    grabbed?: boolean;
    refused?: boolean;
}

// an intersection, as `BarState` and `CellState`: compared member by member, a registry's state
// is assignable to the default's (`TaskPartState` alone is invariant in `T`)
export type RowState<T extends GanttTypes = AnyTypes> = TaskPartState<T> & {
    /** its depth, 1 at the root */
    level: number;
};

/** @internal a part's state from its row and its record */
export function taskState(
    row: RowContext,
    attributes: Record<string, string> | undefined,
): TaskPartState {
    return {
        task: row.task(),
        index: row.index(),
        level: row.row().level,
        ...flagsOf(attributes),
    };
}

/** @internal the row height */
export const rowHeight = (context: GanttContext): Signal<number> =>
    ganttValue(context, () => context.model().get("row-height"), "model");

/**
 * One row of the treegrid: `<div ganttRow>` in `<ng-template ganttRowsItem>`, its `[ganttCell]`s
 * and its `[ganttTimelineCell]` inside. `#row="ganttRow"` gives its `state()`.
 */
@Directive({ selector: "[ganttRow]", exportAs: "ganttRow" })
export class GanttRowDirective {
    private readonly context = injectGanttContext("[ganttRow]");
    private readonly row = injectRowContext("[ganttRow]");
    private readonly attributes = ganttValue(
        this.context,
        () =>
            this.context
                .engine()
                .get("row-attributes-by", { taskId: this.row.row().taskId }),
        "row",
        ganttTasks(() => this.row.row().taskId),
    );
    private readonly height = rowHeight(this.context);

    /** what it shows */
    readonly state: Signal<RowState> = computed(
        () => taskState(this.row, this.attributes()) as RowState,
    );

    constructor() {
        bindPart(
            injectHost(),
            () => this.attributes() ?? {},
            () => ({
                position: "absolute",
                insetBlockStart: px(this.row.index() * this.height()),
                insetInlineStart: "0px",
                blockSize: px(this.height()),
                inlineSize: "max-content",
                minInlineSize: "100%",
                display: "flex",
            }),
        );
    }
}
