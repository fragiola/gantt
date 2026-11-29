import type { ExampleMeta } from "../meta-types";

export default {
    title: "Project plan",
    description:
        "A release plan with a task list of three columns beside the timeline, nested phases and milestones, walked by the keyboard as one treegrid.",
    category: "basics",
    order: 2,
    features: ["columns", "Cell column", "treegrid keyboard", "sticky columns"],
    docs: "/docs/concepts/composition",
    height: 560,
} satisfies ExampleMeta;
