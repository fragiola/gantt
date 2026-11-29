// The entry of @fragiola/gantt-vue/drag: the drag feature (`drag()`, the core's), the handles a
// bar renders for it (`ResizeHandle`, `ProgressHandle`) and its `DragPreview`. A chart that never
// imports it does not ship them.

export * from "@fragiola/gantt/drag";
export {
    DragPreview,
    type DragPreviewProps,
    type DragPreviewSlots,
    type DragPreviewState,
} from "./drag-preview";
export {
    ProgressHandle,
    type ProgressHandleProps,
    type ProgressHandleSlots,
    type ProgressHandleState,
    ResizeHandle,
    type ResizeHandleProps,
    type ResizeHandleSlots,
    type ResizeHandleState,
} from "./handles";
