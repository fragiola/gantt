import type { ExampleMeta } from "../meta-types";

export default {
    title: "Zoom",
    description:
        "Ctrl and the wheel, a pinch or the buttons zoom the time scale through three levels, anchored at the pointer: the date under it stays under it.",
    category: "interaction",
    order: 3,
    features: ["zoom()", "zoom.in", "zoom.out", "zoom-level", "Ctrl+wheel"],
    docs: "/docs/guides/zoom",
    height: 500,
} satisfies ExampleMeta;
