import type { ExampleMeta } from "../meta-types";

export default {
    title: "Drag, resize and progress",
    description:
        "Move a bar, pull either end, drag its progress, by pointer and by keyboard: the bar, its links and its summary follow the preview, and the drop runs one command.",
    category: "interaction",
    order: 1,
    features: [
        "drag()",
        "ResizeHandle",
        "ProgressHandle",
        "DragPreview",
        "onAnnounce",
    ],
    docs: "/docs/guides/drag",
    height: 440,
} satisfies ExampleMeta;
