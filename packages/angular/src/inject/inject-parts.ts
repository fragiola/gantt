// The part injection functions (React's part hooks, Vue's part composables): the directives are the
// parts, so these give the enclosing part's state to a component inside it (or on its element),
// as Calendar's and Tree's do.
import { inject, type Signal } from "@angular/core";
import type { AnyTypes, GanttTypes } from "@fragiola/gantt";
import { type BarState, GanttBarDirective } from "../bar/bar.directive";
import { GanttLinkDirective, type LinkState } from "../links/links.directive";
import {
    type CellState,
    GanttCellDirective,
    GanttTimelineCellDirective,
} from "../rows/cell.directive";
import { GanttRowDirective, type RowState } from "../rows/row.directive";
import {
    GanttScaleCellDirective,
    type ScaleCellState,
} from "../scale/scale.directive";

/** The directive a component is inside, or the error naming where it belongs. */
function enclosing<D>(
    type: new (...args: never[]) => D,
    name: string,
    part: string,
): D {
    const directive = inject(type, { optional: true });
    if (!directive) throw new Error(`${name} must be used inside ${part}`);
    return directive;
}

/** The enclosing `[ganttRow]`'s state. */
export function injectRow<T extends GanttTypes = AnyTypes>(): Signal<
    RowState<T>
> {
    return enclosing(GanttRowDirective, "injectRow", "[ganttRow]")
        .state as unknown as Signal<RowState<T>>;
}

/** The enclosing `[ganttCell]`'s (or `[ganttTimelineCell]`'s) state. */
export function injectCell<T extends GanttTypes = AnyTypes>(): Signal<
    CellState<T>
> {
    const cell =
        inject(GanttCellDirective, { optional: true }) ??
        enclosing(
            GanttTimelineCellDirective,
            "injectCell",
            "[ganttCell] or [ganttTimelineCell]",
        );
    return cell.state as unknown as Signal<CellState<T>>;
}

/** The enclosing `*ganttBar`'s state. */
export function injectBar<T extends GanttTypes = AnyTypes>(): Signal<
    BarState<T> | undefined
> {
    return enclosing(GanttBarDirective, "injectBar", "*ganttBar")
        .state as unknown as Signal<BarState<T> | undefined>;
}

/** The enclosing `[ganttLink]`'s state. */
export function injectLink(): Signal<LinkState | undefined> {
    return enclosing(GanttLinkDirective, "injectLink", "[ganttLink]").state;
}

/** The enclosing `[ganttScaleCell]`'s state. */
export function injectScaleCell(): Signal<ScaleCellState | undefined> {
    return enclosing(
        GanttScaleCellDirective,
        "injectScaleCell",
        "[ganttScaleCell]",
    ).state;
}
