import type { ExampleMeta } from "../meta-types";

export default {
    title: "Toolbar",
    description:
        "Buttons outside the chart run commands on its model: add, delete, indent, outdent, expand, collapse and zoom, each disabled when the model says no.",
    category: "recipes",
    order: 2,
    features: [
        "useGanttRef",
        "model.can",
        "task.add",
        "task.remove",
        "focus-task",
    ],
    docs: "/docs/concepts/model-and-commands",
    height: 460,
} satisfies ExampleMeta;
