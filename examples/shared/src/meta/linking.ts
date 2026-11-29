import type { ExampleMeta } from "../meta-types";

export default {
    title: "Linking",
    description:
        "Draw a dependency from a bar's start or finish to another bar, by pointer or by keyboard; the ends give its type and the model refuses a cycle.",
    category: "interaction",
    order: 2,
    features: [
        "linking()",
        "LinkHandle",
        "LinkPreview",
        "link.add",
        "model.can",
    ],
    docs: "/docs/guides/linking",
    height: 440,
} satisfies ExampleMeta;
