import type { ExampleMeta } from "../meta-types";

export default {
    title: "Tooltips",
    description:
        "Hover a bar to see its task's name, dates and progress in a tooltip of the app's, read from the model; the bar still drags and clicks as before.",
    category: "recipes",
    order: 4,
    features: ["Tooltip", "useGanttValue", "task-span-by"],
    docs: "/docs/guides/styling-css",
    height: 420,
} satisfies ExampleMeta;
