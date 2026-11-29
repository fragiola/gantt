// The entry of @fragiola/gantt-vue/reorder: the reorder feature (`reorder()`, the core's) and the
// `DropIndicator` a row drag shows. A chart that never imports it does not ship them.

export * from "@fragiola/gantt/reorder";
export {
    DropIndicator,
    type DropIndicatorProps,
    type DropIndicatorSlots,
    type DropIndicatorState,
} from "./drop-indicator";
