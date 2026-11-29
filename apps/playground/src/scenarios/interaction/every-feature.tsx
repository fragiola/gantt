import { baselines } from "@fragiola/gantt-react/baselines";
import { drag } from "@fragiola/gantt-react/drag";
import { linking } from "@fragiola/gantt-react/linking";
import { reorder } from "@fragiola/gantt-react/reorder";
import { selection } from "@fragiola/gantt-react/selection";
import { zoom } from "@fragiola/gantt-react/zoom";
import "../../fixture/fixture.css";
import { FixtureGantt, PROJECT, useFixtureModel } from "../../fixture/gantt";
import { useInspector } from "../../inspector/context";

// The small project with every interactive feature, unstyled, with the Inspector on: drag a bar,
// a resize or a progress handle, draw a link from a handle, drag a row by its cell, select with
// clicks and Space, zoom with Ctrl+wheel. Each gesture commits one command (the Inspector lists
// it); the State view shows `data-dragging`, `data-grabbed` and `data-refused` while it runs.

const FEATURES = [
    selection(),
    drag(),
    linking(),
    zoom({ level: 2 }),
    reorder(),
    baselines(),
] as const;

export default function EveryFeature() {
    const model = useFixtureModel(PROJECT, FEATURES);
    useInspector(model);
    return <FixtureGantt model={model} />;
}
