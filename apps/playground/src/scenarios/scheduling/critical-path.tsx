import { criticalPath } from "@fragiola/gantt-react/critical-path";
import { drag } from "@fragiola/gantt-react/drag";
import { scheduling } from "@fragiola/gantt-react/scheduling";
import { workingTime } from "@fragiola/gantt-react/working-time";
import "../../fixture/fixture.css";
import { FixtureGantt, PROJECT, useFixtureModel } from "../../fixture/gantt";
import { useInspector } from "../../inspector/context";

// Working time, auto-scheduling and the critical path over the small project: weekends are not
// working days, a moved task pushes its successors (one event per move), and the critical tasks
// and links carry `data-critical`.

const FEATURES = [drag(), workingTime(), scheduling(), criticalPath()] as const;

const DOCUMENT = {
    ...PROJECT,
    settings: {
        ...PROJECT.settings,
        workingTime: { weekdays: [1, 2, 3, 4, 5] },
    },
};

export default function CriticalPath() {
    const model = useFixtureModel(DOCUMENT, FEATURES);
    useInspector(model);
    return (
        <div className="fixture">
            <div className="fixture-toolbar">
                <button
                    type="button"
                    onClick={() => model.run("project.schedule", {})}
                >
                    Schedule
                </button>
            </div>
            <FixtureGantt model={model} label="Critical path" />
        </div>
    );
}
