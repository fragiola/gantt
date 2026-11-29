// The package's surface, as packages/react's and packages/vue's: the whole core re-exported, the
// documented API besides it (a directive per React primitive, `GANTT`, the injection functions), no
// shadowed core name, each feature from its own entry point (its directives, and the core's
// feature re-exported), an entry reaching another only through its public API (`internal` holds
// what they share), and no CSS, text or chart rule shipped.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import * as core from "@fragiola/gantt";
import * as coreBaselines from "@fragiola/gantt/baselines";
import * as coreDrag from "@fragiola/gantt/drag";
import * as coreLinking from "@fragiola/gantt/linking";
import * as coreReorder from "@fragiola/gantt/reorder";
import * as coreSelection from "@fragiola/gantt/selection";
import { describe, expect, it } from "vitest";
import { exportedNames } from "../../../scripts/exported-names.ts";
import * as baselines from "../baselines/public-api";
import * as criticalPath from "../critical-path/public-api";
import * as dragEntry from "../drag/public-api";
import * as linking from "../linking/public-api";
import * as reorder from "../reorder/public-api";
import * as scheduling from "../scheduling/public-api";
import * as selection from "../selection/public-api";
import * as angular from "../src/public-api";
import * as workingTime from "../working-time/public-api";
import * as zoom from "../zoom/public-api";

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf-8");

function sources(dir: string): string[] {
    return readdirSync(join(root, dir)).flatMap((name) => {
        const path = `${dir}/${name}`;
        return statSync(join(root, path)).isDirectory()
            ? sources(path)
            : [path];
    });
}

const FEATURES = [
    "selection",
    "drag",
    "linking",
    "zoom",
    "working-time",
    "scheduling",
    "critical-path",
    "baselines",
    "reorder",
];

/** Every source of the package: the main entry, `internal` and the features' entries. */
const SOURCES = ["src", "internal", ...FEATURES]
    .flatMap(sources)
    .filter((path) => path.endsWith(".ts"));

/** The package's own runtime exports: the documented API (AGENTS.md, "The primitive contract"). */
const OWN = [
    "GANTT",
    "GanttBarDirective",
    "GanttCellDirective",
    "GanttLinkDirective",
    "GanttLinksDirective",
    "GanttLinksItemDirective",
    "GanttProgressDirective",
    "GanttRootDirective",
    "GanttRowDirective",
    "GanttRowsDirective",
    "GanttRowsItemDirective",
    "GanttScaleCellDirective",
    "GanttScaleDirective",
    "GanttScaleItemDirective",
    "GanttScaleRowDirective",
    "GanttScaleRowItemDirective",
    "GanttTimelineCellDirective",
    "GanttToggleDirective",
    "createGanttRef",
    "injectBar",
    "injectCell",
    "injectGantt",
    "injectGanttRef",
    "injectGanttValue",
    "injectLink",
    "injectRow",
    "injectScaleCell",
];

/** React's `Gantt` namespace (packages/react, packages/vue's index test). */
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

/** The adapter's own exports of an entry (what the core's entry does not have). */
const own = (entry: object, coreEntry: object) =>
    Object.keys(entry)
        .filter((name) => !(name in coreEntry))
        .sort();

describe("the package's surface", () => {
    it("re-exports the whole core", () => {
        const all: Record<string, unknown> = { ...angular };
        for (const [name, value] of Object.entries(core)) {
            expect(all[name]).toBe(value);
        }
    });

    it("adds exactly its documented API, and shadows no core name", () => {
        expect(own(angular, core)).toEqual([...OWN].sort());
        for (const name of exportedNames(read("src/public-api.ts"))) {
            expect(name in core).toBe(false);
        }
    });

    it("has a directive for every React primitive, and GANTT lists the main entry's", () => {
        for (const name of PRIMITIVES) {
            expect(OWN).toContain(`Gantt${name}Directive`);
        }
        expect(angular.GANTT).toHaveLength(
            OWN.filter((name) => name.endsWith("Directive")).length,
        );
        for (const directive of angular.GANTT) {
            expect(OWN).toContain(directive.name);
        }
    });

    it("mirrors every feature entry: the core's feature, and the adapter's directives", () => {
        expect(dragEntry.drag).toBe(coreDrag.drag);
        expect(linking.linking).toBe(coreLinking.linking);
        expect(reorder.reorder).toBe(coreReorder.reorder);
        expect(baselines.baselines).toBe(coreBaselines.baselines);
        expect(selection.selection).toBe(coreSelection.selection);
        expect(typeof zoom.zoom).toBe("function");
        expect(typeof workingTime.workingTime).toBe("function");
        expect(typeof scheduling.scheduling).toBe("function");
        expect(typeof criticalPath.criticalPath).toBe("function");
        expect(own(dragEntry, coreDrag)).toEqual([
            "GanttDragPreviewDirective",
            "GanttProgressHandleDirective",
            "GanttResizeHandleDirective",
        ]);
        expect(own(linking, coreLinking)).toEqual([
            "GanttLinkHandleDirective",
            "GanttLinkPreviewDirective",
        ]);
        expect(own(reorder, coreReorder)).toEqual([
            "GanttDropIndicatorDirective",
        ]);
        expect(own(baselines, coreBaselines)).toEqual([
            "GanttBaselineDirective",
        ]);
        expect(own(selection, coreSelection)).toEqual([
            "GanttSelectionRootDirective",
        ]);
    });

    it("an entry reaches another only through its public API, and the main entry imports no feature", () => {
        for (const path of SOURCES) {
            const entry = path.split("/")[0];
            for (const [, specifier = ""] of read(path).matchAll(
                /from "(\.[^"]*)"/g,
            )) {
                const target = join(path, "..", specifier).split("/")[0];
                expect(target, `${path} imports ${specifier}`).toBe(entry);
            }
            if (entry === "src" || entry === "internal") {
                expect(read(path)).not.toMatch(
                    /from "@fragiola\/gantt(-angular)?\/(?!internal")[a-z]/,
                );
            }
        }
    });

    it("ships no CSS, no class name and no text", () => {
        for (const path of SOURCES) {
            const source = read(path);
            expect(path).not.toMatch(/\.css$/);
            expect(source).not.toMatch(/class: "/);
            expect(source).not.toMatch(/aria-label/);
        }
    });
});
