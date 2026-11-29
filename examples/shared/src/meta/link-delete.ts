import type { ExampleMeta } from "../meta-types";

export default {
    title: "Deleting a link",
    description:
        "Click a link to select it, then delete it with the app's button or the Delete key; each link is drawn with a wide stroke that takes the pointer.",
    category: "recipes",
    order: 5,
    features: ["onLinkClick", "link.remove", "Link render"],
    docs: "/docs/guides/linking",
    height: 440,
} satisfies ExampleMeta;
