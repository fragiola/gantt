// The entry of @fragiola/gantt-angular/selection: the selection feature (`selection()`, the
// core's) and the root's controlled selection (`[ganttRoot][(selected)]`). Its state is on the
// parts' `data-*` and in the model's keys. A chart that never imports it does not ship it.

export * from "@fragiola/gantt/selection";
export { GanttSelectionRootDirective } from "./directives/selection-root.directive";
