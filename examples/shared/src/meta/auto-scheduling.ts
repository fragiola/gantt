import type { ExampleMeta } from "../meta-types";

export default {
    title: "Auto-scheduling and the critical path",
    description:
        "Tasks start as soon as their links allow, a moved task pushes its successors in the same step, and the critical path is drawn red with each task's slack.",
    category: "scheduling",
    order: 2,
    features: [
        "scheduling()",
        "criticalPath()",
        "lag",
        "data-critical",
        "task-slack-by",
    ],
    docs: "/docs/guides/scheduling",
    height: 420,
} satisfies ExampleMeta;
