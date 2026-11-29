// The entry of @fragiola/gantt-angular/baselines: the baselines feature (`baselines()`, the core's)
// and the `*ganttBaseline` a timeline cell renders for it. A chart that never imports it does not
// ship them.

export * from "@fragiola/gantt/baselines";
export {
    type BaselineContext,
    type BaselineState,
    GanttBaselineDirective,
} from "./directives/baseline.directive";
