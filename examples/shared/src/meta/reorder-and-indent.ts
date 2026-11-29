import type { ExampleMeta } from "../meta-types";

export default {
    title: "Reorder and indent",
    description:
        "Drag a row to another place or into a summary, or press Alt with the arrows to move, indent and outdent it; the drop indicator shows where it lands.",
    category: "interaction",
    order: 4,
    features: [
        "reorder()",
        "DropIndicator",
        "task.reorder",
        "task.indent",
        "task.outdent",
    ],
    docs: "/docs/guides/reorder",
    height: 460,
} satisfies ExampleMeta;
