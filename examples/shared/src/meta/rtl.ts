import type { ExampleMeta } from "../meta-types";

export default {
    title: "Right to left",
    description:
        "A plan in Arabic, right to left: time runs from the right, the list sticks to the inline start, the links are mirrored and a grabbed bar's arrows follow the reading order.",
    category: "basics",
    order: 5,
    features: ["dir=rtl", "logical properties", "locale", "links mirrored"],
    docs: "/docs/guides/rtl",
    height: 360,
} satisfies ExampleMeta;
