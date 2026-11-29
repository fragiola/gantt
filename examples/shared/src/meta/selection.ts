import type { ExampleMeta } from "../meta-types";

export default {
    title: "Selection",
    description:
        "Select tasks with a click, Ctrl and Shift, or Space and Shift with the arrows; rows and bars carry data-selected and the selection is model state.",
    category: "interaction",
    order: 5,
    features: [
        "selection()",
        "selection.set",
        "selected-task-ids",
        "data-selected",
    ],
    docs: "/docs/guides/selection",
    height: 440,
} satisfies ExampleMeta;
