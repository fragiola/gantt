// The entry of @fragiola/gantt-angular/reorder: the reorder feature (`reorder()`, the core's) and
// the `*ganttDropIndicator` a row drag shows. A chart that never imports it does not ship them.

export * from "@fragiola/gantt/reorder";
export {
    type DropIndicatorContext,
    type DropIndicatorState,
    GanttDropIndicatorDirective,
} from "./directives/drop-indicator.directive";
