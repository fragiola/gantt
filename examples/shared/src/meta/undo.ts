import type { ExampleMeta } from "../meta-types";

export default {
    title: "Undo and redo",
    description:
        "Every change of the tasks and links is a step: undo and redo put the plan back with one batch, by button or with Ctrl+Z and Ctrl+Shift+Z.",
    category: "recipes",
    order: 7,
    features: [
        "model.subscribe",
        "batch",
        "UndoManager",
        "drag()",
        "linking()",
    ],
    docs: "/docs/guides/undo",
    height: 460,
} satisfies ExampleMeta;
