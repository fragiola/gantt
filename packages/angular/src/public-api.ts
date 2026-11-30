// @fragiola/gantt-angular: the Gantt primitives as standalone, zoneless attribute directives (one
// per part, on your own elements; `GANTT` lists them), their injection functions, and the whole
// core (`export *`), so that an Angular app installs and imports one package. A local export
// would shadow a core name of the same spelling: tests/index.test.ts fails on one. The features'
// directives are in their entries (`@fragiola/gantt-angular/drag`, …).
export * from "@fragiola/gantt";
export {
    type BarContext,
    type BarState,
    GanttBarDirective,
} from "./bar/bar.directive";
export {
    GanttProgressDirective,
    type ProgressState,
} from "./bar/progress.directive";
export {
    createGanttRef,
    type GanttHandle,
    type GanttRef,
    injectGanttRef,
} from "./inject/create-gantt-ref";
export {
    type InjectGanttResult,
    injectGantt,
    injectGanttValue,
} from "./inject/inject-gantt";
export {
    injectBar,
    injectCell,
    injectLink,
    injectRow,
    injectScaleCell,
} from "./inject/inject-parts";
export {
    GanttLinkDirective,
    GanttLinksDirective,
    GanttLinksItemDirective,
    type LinkContext,
    type LinkState,
    type LinksItemContext,
    type LinksState,
} from "./links/links.directive";
export { GANTT } from "./root/gantt";
export { GanttRootDirective, type RootState } from "./root/root.directive";
export {
    type CellState,
    GanttCellDirective,
    GanttTimelineCellDirective,
} from "./rows/cell.directive";
export {
    GanttRowDirective,
    type RowState,
    type TaskPartState,
} from "./rows/row.directive";
export {
    GanttRowsDirective,
    GanttRowsItemDirective,
    type RowsItemContext,
    type RowsState,
} from "./rows/rows.directive";
export {
    GanttToggleDirective,
    type ToggleState,
} from "./rows/toggle.directive";
export {
    GanttScaleCellDirective,
    GanttScaleDirective,
    GanttScaleItemDirective,
    GanttScaleRowDirective,
    GanttScaleRowItemDirective,
    type ScaleCellState,
    type ScaleItemContext,
    type ScaleRowItemContext,
    type ScaleRowState,
    type ScaleState,
} from "./scale/scale.directive";
