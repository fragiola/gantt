// The entry of @fragiola/gantt-react/linking: the linking feature (`linking()`, the core's), the
// `LinkHandle` a bar renders for it and its `LinkPreview`. A chart that never imports it does not
// ship them.

export * from "@fragiola/gantt/linking";
export {
    LinkHandle,
    type LinkHandleProps,
    type LinkHandleState,
} from "./link-handle";
export {
    LinkPreview,
    type LinkPreviewProps,
    type LinkPreviewState,
} from "./link-preview";
