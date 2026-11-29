import { useState } from "react";
import "../../fixture/fixture.css";
import { FixtureGantt, PROJECT, useFixtureModel } from "../../fixture/gantt";
import { useInspector } from "../../inspector/context";

// The command bus from code: each button runs one command and shows its result object (a refusal
// is a result, never a throw). The Inspector lists every commit.

export default function Commands() {
    const model = useFixtureModel(PROJECT, []);
    useInspector(model);
    const [result, setResult] = useState("");
    const run = (name: string, payload: unknown) =>
        setResult(
            JSON.stringify(model.dispatch({ command: name, payload }), null, 2),
        );
    return (
        <div className="fixture">
            <div className="fixture-toolbar">
                <button
                    type="button"
                    onClick={() =>
                        run("task.add", {
                            task: {
                                type: "task",
                                start: "2026-12-15",
                                end: "2026-12-18",
                                data: { name: "New task" },
                            },
                        })
                    }
                >
                    Add a task
                </button>
                <button
                    type="button"
                    onClick={() =>
                        run("task.move", {
                            taskId: "build",
                            delta: { days: 1 },
                        })
                    }
                >
                    Move build a day
                </button>
                <button
                    type="button"
                    onClick={() =>
                        run("link.add", {
                            link: {
                                fromTaskId: "launch",
                                toTaskId: "design",
                                type: "finish-to-start",
                            },
                        })
                    }
                >
                    Add a cycle (refused)
                </button>
                <button
                    type="button"
                    onClick={() =>
                        run("task.set-expanded", {
                            taskId: "plan",
                            expanded: false,
                        })
                    }
                >
                    Collapse the plan
                </button>
            </div>
            <FixtureGantt model={model} label="Commands" />
            <pre data-testid="result">{result}</pre>
        </div>
    );
}
