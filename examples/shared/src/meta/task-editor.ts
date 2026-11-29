import type { ExampleMeta } from "../meta-types";

export default {
    title: "Task editor",
    description:
        "A click on a task opens a dialog of the app's to edit its name, dates and progress; saving runs one batch, refused as a whole when a date is wrong.",
    category: "recipes",
    order: 1,
    features: [
        "onTaskClick",
        "batch",
        "task.set-data",
        "task.update",
        "Dialog",
    ],
    docs: "/docs/concepts/model-and-commands",
    height: 460,
} satisfies ExampleMeta;
