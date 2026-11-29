import { baselines } from "@fragiola/gantt-react/baselines";
import { criticalPath } from "@fragiola/gantt-react/critical-path";
import { drag } from "@fragiola/gantt-react/drag";
import { linking } from "@fragiola/gantt-react/linking";
import { reorder } from "@fragiola/gantt-react/reorder";
import { scheduling } from "@fragiola/gantt-react/scheduling";
import { selection } from "@fragiola/gantt-react/selection";
import { workingTime } from "@fragiola/gantt-react/working-time";
import { zoom } from "@fragiola/gantt-react/zoom";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
    FixtureGantt,
    largeProject,
    useFixtureModel,
} from "../../src/fixture/gantt";
import "../../src/fixture/fixture.css";

// The stress fixture: every feature, 10 000 tasks under 100 summaries and 10 000 links. The
// render-count and DOM-count referee (e2e/stress.spec.ts): whatever the scroll, the DOM holds the
// window's rows, cells and links, and a drag frame touches only its bar.

const FEATURES = [
    selection(),
    drag(),
    linking(),
    zoom(),
    workingTime(),
    scheduling(),
    criticalPath(),
    baselines(),
    reorder(),
] as const;

const DOCUMENT = largeProject(10_000);

function App() {
    const model = useFixtureModel(DOCUMENT, FEATURES);
    return <FixtureGantt model={model} label="Stress plan" />;
}

const container = document.getElementById("app");
if (!container) throw new Error("no #app");
createRoot(container).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
