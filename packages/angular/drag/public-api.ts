// The entry of @fragiola/gantt-angular/drag: the drag feature (`drag()`, the core's), the handles
// a bar renders for it (`[ganttResizeHandle]`, `[ganttProgressHandle]`) and its
// `*ganttDragPreview`. A chart that never imports it does not ship them.

export * from "@fragiola/gantt/drag";
export {
    type DragPreviewContext,
    type DragPreviewState,
    GanttDragPreviewDirective,
} from "./directives/drag-preview.directive";
export {
    GanttProgressHandleDirective,
    GanttResizeHandleDirective,
    type ResizeHandleState,
} from "./directives/handles.directive";
