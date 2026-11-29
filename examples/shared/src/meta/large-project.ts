import type { ExampleMeta } from "../meta-types";

export default {
    title: "A large project",
    description:
        "Ten thousand tasks and ten thousand links: only the rows, cells and links in view are rendered, and a scroll renders only the rows entering the window.",
    category: "data",
    order: 1,
    features: ["virtualization", "visible-rows", "visible-links", "10k tasks"],
    docs: "/docs/guides/large-projects",
    height: 600,
} satisfies ExampleMeta;
