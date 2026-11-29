// The entry of @fragiola/gantt-react/baselines: the baselines feature (`baselines()`, the core's)
// and the `Baseline` a timeline cell renders for it. A chart that never imports it does not ship
// them.

export * from "@fragiola/gantt/baselines";
export { Baseline, type BaselineProps, type BaselineState } from "./baseline";
