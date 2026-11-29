import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
    FixtureGantt,
    PROJECT,
    useFixtureModel,
} from "../../src/fixture/gantt";
import "../../src/fixture/fixture.css";

// The bare fixture: no feature installed. The rows, the scale, the bars and the links render, the
// treegrid keeps one roving tab stop and expands and collapses; nothing can be dragged, linked,
// selected or reordered (the feature parts render nothing a press would take).

function App() {
    const model = useFixtureModel(PROJECT, []);
    return <FixtureGantt model={model} />;
}

const container = document.getElementById("app");
if (!container) throw new Error("no #app");
createRoot(container).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
