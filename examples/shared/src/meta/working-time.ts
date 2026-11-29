import type { ExampleMeta } from "../meta-types";

export default {
    title: "Working time",
    description:
        "Weekdays only, with holidays as exceptions: a moved task keeps its working days and skips the weekend, and the non-working days are shaded.",
    category: "scheduling",
    order: 1,
    features: [
        "workingTime()",
        "settings.workingTime",
        "data-non-working",
        "task-duration-by",
    ],
    docs: "/docs/guides/working-time",
    height: 360,
} satisfies ExampleMeta;
