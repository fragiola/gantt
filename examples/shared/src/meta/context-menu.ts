import type { ExampleMeta } from "../meta-types";

export default {
    title: "Context menu",
    description:
        "A right click on a task, or Shift+F10 on a focused cell, opens the app's menu of actions, each run through the model and disabled where it would be refused.",
    category: "recipes",
    order: 3,
    features: ["onContextMenu", "model.can", "batch", "menu pattern"],
    docs: "/docs/concepts/model-and-commands",
    height: 440,
} satisfies ExampleMeta;
