import type { ExampleMeta } from "../meta-types";

export default {
    title: "Baselines",
    description:
        "Each task's approved plan drawn under its bar: slip a task and see how far it moved, then snapshot the current dates as the new baseline.",
    category: "scheduling",
    order: 3,
    features: [
        "baselines()",
        "Baseline",
        "project.set-baseline",
        "task.set-baseline",
    ],
    docs: "/docs/guides/baselines",
    height: 440,
} satisfies ExampleMeta;
