// `[ganttCell]` and `[ganttTimelineCell]` (D12): a row's gridcells. The list's cells are sticky at
// the inline start (give each one after the first its offset: `[style.inset-inline-start]`), so
// the list and the timeline scroll as one grid and can never drift; the timeline cell is as wide
// as the time axis and holds the bar. One of them is the treegrid's tab stop (roving focus).
import { computed, Directive, input, type Signal } from "@angular/core";
import type { AnyTypes, GanttTypes } from "@fragiola/gantt";
import {
    bindPart,
    type GanttContext,
    ganttTasks,
    ganttValue,
    injectGanttContext,
    injectHost,
    injectRowContext,
    px,
    type RowContext,
} from "@fragiola/gantt-angular/internal";
import { type TaskPartState, taskState } from "./row.directive";

export type CellState<T extends GanttTypes = AnyTypes> = TaskPartState<T> & {
    /** its column, 0 the list's first, the column count the timeline cell's */
    column: number;
};

/** A column input: a bare attribute (`ganttCell`) is the first column. */
function columnInput(value: unknown): number {
    if (value === "" || value === undefined || value === null) return 0;
    const number = Number(value);
    return Number.isNaN(number) ? 0 : number;
}

/** @internal a gridcell's attributes and state: a list cell's (`column`), or the timeline cell's */
function bindCell(
    context: GanttContext,
    row: RowContext,
    column: () => number | undefined,
): Signal<CellState> {
    const element = injectHost();
    const at = ganttValue(
        context,
        () => {
            const given = column();
            return given === undefined
                ? Number(
                      context.engine().get("root-attributes")["aria-colcount"],
                  ) - 1
                : given;
        },
        "model",
    );
    const width = ganttValue(
        context,
        () => context.model().get("axis").width,
        "model",
    );
    const attributes = ganttValue(
        context,
        () =>
            context.engine().get("gridcell-attributes-by", {
                taskId: row.row().taskId,
                column: at(),
            }),
        "row",
        ganttTasks(() => row.row().taskId),
    );
    const timeline = column() === undefined;
    if (!timeline && !element.style.getPropertyValue("inset-inline-start")) {
        // a default the app's style overrides (the first cell's offset)
        element.style.setProperty("inset-inline-start", "0px");
    }
    bindPart(
        element,
        attributes,
        timeline
            ? () => ({
                  position: "relative",
                  flex: "none",
                  inlineSize: px(width()),
              })
            : () => ({ position: "sticky", flex: "none", zIndex: 1 }),
    );
    return computed(() => ({
        ...taskState(row, attributes()),
        column: at(),
    }));
}

/**
 * A cell of the task list (`role="gridcell"`), sticky at the inline start: `<div ganttCell>` (the
 * first column) or `<div [ganttCell]="1">`. `#cell="ganttCell"` gives its `state()`.
 */
@Directive({ selector: "[ganttCell]", exportAs: "ganttCell" })
export class GanttCellDirective {
    /** its column in the list (default 0): set it on every cell after the first */
    readonly ganttCell = input(0, { transform: columnInput });

    /** what it shows */
    readonly state: Signal<CellState> = bindCell(
        injectGanttContext("[ganttCell]"),
        injectRowContext("[ganttCell]"),
        () => this.ganttCell(),
    );
}

/**
 * The row's timeline cell (`role="gridcell"`), as wide as the time axis: `<div ganttTimelineCell>`,
 * its `*ganttBar` inside. `#cell="ganttTimelineCell"` gives its `state()`.
 */
@Directive({ selector: "[ganttTimelineCell]", exportAs: "ganttTimelineCell" })
export class GanttTimelineCellDirective {
    /** what it shows */
    readonly state: Signal<CellState> = bindCell(
        injectGanttContext("[ganttTimelineCell]"),
        injectRowContext("[ganttTimelineCell]"),
        () => undefined,
    );
}
