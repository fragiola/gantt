import type { ScaleUnit } from "@fragiola/gantt-react";
import "../../fixture/fixture.css";
import { FixtureGantt, PROJECT, useFixtureModel } from "../../fixture/gantt";
import { useInspector } from "../../inspector/context";

// The time scale's rows (D10): each button runs one `settings.set` with a set of scale rows and a
// cell width; the cells of every row are computed for the window only (scroll to see them come).

const PRESETS: {
    label: string;
    scales: { unit: ScaleUnit; step: number }[];
    cellWidth: number;
}[] = [
    {
        label: "Days and hours",
        scales: [
            { unit: "day", step: 1 },
            { unit: "hour", step: 6 },
        ],
        cellWidth: 30,
    },
    {
        label: "Months and days",
        scales: [
            { unit: "month", step: 1 },
            { unit: "day", step: 1 },
        ],
        cellWidth: 40,
    },
    {
        label: "Months, weeks",
        scales: [
            { unit: "month", step: 1 },
            { unit: "week", step: 1 },
        ],
        cellWidth: 80,
    },
    {
        label: "Years, quarters, months",
        scales: [
            { unit: "year", step: 1 },
            { unit: "quarter", step: 1 },
            { unit: "month", step: 1 },
        ],
        cellWidth: 60,
    },
];

export default function Scales() {
    const model = useFixtureModel(PROJECT, []);
    useInspector(model);
    return (
        <div className="fixture">
            <div className="fixture-toolbar">
                {PRESETS.map((preset) => (
                    <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                            model.run("settings.set", {
                                settings: {
                                    scales: preset.scales,
                                    cellWidth: preset.cellWidth,
                                },
                            })
                        }
                    >
                        {preset.label}
                    </button>
                ))}
            </div>
            <FixtureGantt model={model} label="Scales" />
        </div>
    );
}
