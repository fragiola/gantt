import type { ExampleMeta } from "../meta-types";

export default {
    title: "An inclusive end",
    description:
        "The document's ends are exclusive; the Finish column shows and takes the task's last day, written back as the day after.",
    category: "recipes",
    order: 8,
    features: ["exclusive end", "task.update", "useGantt"],
    docs: "/docs/concepts/dates-and-time",
    height: 420,
} satisfies ExampleMeta;
