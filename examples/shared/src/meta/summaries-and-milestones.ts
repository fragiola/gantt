import type { ExampleMeta } from "../meta-types";

export default {
    title: "Summaries and milestones",
    description:
        "Nested phases whose bars roll up from their tasks, milestones as diamonds, and rows that expand and collapse by pointer and by keyboard.",
    category: "basics",
    order: 4,
    features: [
        "summary",
        "milestone",
        "Toggle",
        "aria-expanded",
        "task.set-expanded",
    ],
    docs: "/docs/concepts/glossary",
    height: 560,
} satisfies ExampleMeta;
