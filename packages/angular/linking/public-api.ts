// The entry of @fragiola/gantt-angular/linking: the linking feature (`linking()`, the core's), the
// `[ganttLinkHandle]` a bar renders for it and its `*ganttLinkPreview`. A chart that never imports
// it does not ship them.

export * from "@fragiola/gantt/linking";
export {
    GanttLinkHandleDirective,
    type LinkHandleState,
} from "./directives/link-handle.directive";
export {
    GanttLinkPreviewDirective,
    type LinkPreviewContext,
    type LinkPreviewState,
} from "./directives/link-preview.directive";
