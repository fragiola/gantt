import { baselines } from "@fragiola/gantt-react/baselines";
import { criticalPath } from "@fragiola/gantt-react/critical-path";
import { drag } from "@fragiola/gantt-react/drag";
import { linking } from "@fragiola/gantt-react/linking";
import { reorder } from "@fragiola/gantt-react/reorder";
import { scheduling } from "@fragiola/gantt-react/scheduling";
import { selection } from "@fragiola/gantt-react/selection";
import { zoom } from "@fragiola/gantt-react/zoom";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
    FixtureGantt,
    PROJECT,
    useFixtureModel,
} from "../../src/fixture/gantt";
import "../../src/fixture/fixture.css";

// The interaction fixture: the small project with every interactive feature, unstyled. `?dir=rtl`
// renders it right to left. The pointer and keyboard specs (e2e/) drive it.

const FEATURES = [
    selection(),
    drag(),
    linking(),
    zoom({ level: 2 }),
    reorder(),
    scheduling(),
    criticalPath(),
    baselines(),
] as const;

function App() {
    const model = useFixtureModel(PROJECT, FEATURES);
    const dir =
        new URLSearchParams(location.search).get("dir") === "rtl"
            ? "rtl"
            : "ltr";
    return <FixtureGantt model={model} dir={dir} />;
}

const container = document.getElementById("app");
if (!container) throw new Error("no #app");
createRoot(container).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
