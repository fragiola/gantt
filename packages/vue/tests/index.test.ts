// The package's surface, as packages/react's: the whole core re-exported, the documented API besides it, no shadowed
// core name, each feature from its own entry (its parts, and the core's feature re-exported), and
// no CSS, text or chart rule shipped (the adapter renders and wires: dates, layout and rules are
// the core's keys).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import * as core from "@fragiola/gantt";
import * as coreBaselines from "@fragiola/gantt/baselines";
import * as coreDrag from "@fragiola/gantt/drag";
import * as coreLinking from "@fragiola/gantt/linking";
import * as coreReorder from "@fragiola/gantt/reorder";
import { describe, expect, it } from "vitest";
import { exportedNames } from "../../../scripts/exported-names.ts";
import * as baselines from "../src/baselines";
import * as criticalPath from "../src/critical-path";
import * as dragEntry from "../src/drag";
import * as vue from "../src/index";
import * as linking from "../src/linking";
import * as reorder from "../src/reorder";
import * as scheduling from "../src/scheduling";
import * as selection from "../src/selection";
import * as workingTime from "../src/working-time";
import * as zoom from "../src/zoom";

const read = (path: string) =>
    readFileSync(join(import.meta.dirname, "..", path), "utf-8");

function sources(dir: string): string[] {
    return readdirSync(join(import.meta.dirname, "..", dir)).flatMap((name) => {
        const path = `${dir}/${name}`;
        return statSync(join(import.meta.dirname, "..", path)).isDirectory()
            ? sources(path)
            : [path];
    });
}

/** The package's own runtime exports: the documented API (AGENTS.md, "The primitive contract"). */
const OWN = [
    "Gantt",
    "createGanttRef",
    "typedGantt",
    "useBar",
    "useCell",
    "useGantt",
    "useGanttRef",
    "useGanttValue",
    "useLink",
    "useRow",
    "useScaleCell",
];

/** The `Gantt` namespace. */
const PRIMITIVES = [
    "Bar",
    "Cell",
    "Link",
    "Links",
    "Progress",
    "Root",
    "Row",
    "Rows",
    "Scale",
    "ScaleCell",
    "ScaleRow",
    "TimelineCell",
    "Toggle",
];

describe("the package's surface", () => {
    it("re-exports the whole core", () => {
        const all: Record<string, unknown> = { ...vue };
        for (const [name, value] of Object.entries(core)) {
            expect(all[name]).toBe(value);
        }
    });

    it("adds exactly its documented API, and shadows no core name", () => {
        const own = Object.keys(vue)
            .filter((name) => !(name in core))
            .sort();
        expect(own).toEqual([...OWN].sort());
        const declared = exportedNames(read("src/index.ts"));
        for (const name of declared) expect(name in core).toBe(false);
    });

    it("has the primitives of the Gantt namespace", () => {
        expect(Object.keys(vue.Gantt).sort()).toEqual(PRIMITIVES);
    });

    it("mirrors every feature entry: the core's feature, and the adapter's parts", () => {
        expect(dragEntry.drag).toBe(coreDrag.drag);
        expect(linking.linking).toBe(coreLinking.linking);
        expect(reorder.reorder).toBe(coreReorder.reorder);
        expect(baselines.baselines).toBe(coreBaselines.baselines);
        expect(typeof selection.selection).toBe("function");
        expect(typeof zoom.zoom).toBe("function");
        expect(typeof workingTime.workingTime).toBe("function");
        expect(typeof scheduling.scheduling).toBe("function");
        expect(typeof criticalPath.criticalPath).toBe("function");
        const parts = (entry: object, coreEntry: object) =>
            Object.keys(entry)
                .filter((name) => !(name in coreEntry))
                .sort();
        expect(parts(dragEntry, coreDrag)).toEqual([
            "DragPreview",
            "ProgressHandle",
            "ResizeHandle",
        ]);
        expect(parts(linking, coreLinking)).toEqual([
            "LinkHandle",
            "LinkPreview",
        ]);
        expect(parts(reorder, coreReorder)).toEqual(["DropIndicator"]);
        expect(parts(baselines, coreBaselines)).toEqual(["Baseline"]);
    });

    it("the main entry imports no feature's code", () => {
        for (const path of sources("src").filter(
            (p) =>
                !/^src\/(selection|drag|linking|zoom|working-time|scheduling|critical-path|baselines|reorder)\//.test(
                    p,
                ),
        )) {
            expect(read(path)).not.toMatch(
                /from "(\.\.\/)+(drag|linking|reorder|baselines)\//,
            );
            expect(read(path)).not.toMatch(/@fragiola\/gantt\/[a-z]/);
        }
    });

    it("ships no CSS, no class name and no text", () => {
        for (const path of sources("src")) {
            const source = read(path);
            expect(path).not.toMatch(/\.css$/);
            expect(source).not.toMatch(/class: "/);
            expect(source).not.toMatch(/aria-label/);
        }
    });
});
