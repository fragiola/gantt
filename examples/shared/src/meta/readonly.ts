import type { ExampleMeta } from "../meta-types";

export default {
    title: "Read only",
    description:
        "The same plan with settings.readonly: every editing command is refused, a press on a bar does not drag it, and every part carries data-readonly.",
    category: "basics",
    order: 6,
    features: ["settings.readonly", "data-readonly", "model.can"],
    docs: "/docs/concepts/model-and-commands",
    height: 440,
} satisfies ExampleMeta;
