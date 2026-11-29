// `pnpm check:package` runs scripts/check-package.ts over the packed packages. These pin its rules.
import { describe, expect, it } from "vitest";
import { FEATURES } from "../../scripts/check-features.ts";
import {
    angularSmokeMain,
    coreSmokeScript,
    exportProblems,
    featureExportProblems,
    publishedExportsProblems,
    reactSmokeMain,
    unlistedPackages,
    vueSmokeApp,
    withoutSource,
} from "../../scripts/check-package.ts";

describe("the package check", () => {
    it("publishes only types, import and default, with targets in dist", () => {
        expect(
            exportProblems({
                ".": { types: "./dist/index.d.ts", import: "./dist/index.js" },
                "./package.json": "./package.json",
            }),
        ).toEqual([]);
        expect(
            exportProblems({
                ".": { "@fragiola/source": "./src/index.ts" },
                "./x": { import: "./src/x.ts" },
            }),
        ).toEqual([
            'exports["."]: the "@fragiola/source" condition is published',
            'exports["."]["@fragiola/source"]: "./src/index.ts" is not in dist',
            'exports["./x"]["import"]: "./src/x.ts" is not in dist',
        ]);
    });

    it("wants the published exports to be the exports without the source condition", () => {
        const exports = {
            ".": {
                "@fragiola/source": "./src/index.ts",
                types: "./dist/index.d.ts",
            },
        };
        expect(withoutSource(exports)).toEqual({
            ".": { types: "./dist/index.d.ts" },
        });
        expect(
            publishedExportsProblems(exports, withoutSource(exports)),
        ).toEqual([]);
        expect(publishedExportsProblems(exports, {})).toHaveLength(1);
    });

    it("wants every feature's subpath exported and packed", () => {
        const files = new Set(["./dist/zoom.js", "./dist/zoom.d.ts"]);
        expect(
            featureExportProblems(
                {
                    "./zoom": {
                        types: "./dist/zoom.d.ts",
                        import: "./dist/zoom.js",
                    },
                    "./drag": {
                        types: "./dist/drag.d.ts",
                        import: "./dist/drag.js",
                    },
                },
                ["zoom", "drag", "linking"],
                files,
            ),
        ).toEqual([
            'exports["./drag"].types: ./dist/drag.d.ts is not packed',
            'exports["./drag"].import: ./dist/drag.js is not packed',
            'exports: no "./linking" (the linking feature)',
        ]);
    });

    it("fails a package that is not the core until its Epic adds its smoke app", () => {
        expect(unlistedPackages(["core", "react", "vue", "angular"])).toEqual(
            [],
        );
        expect(
            unlistedPackages(["core", "react", "vue", "angular", "svelte"]),
        ).toEqual(["svelte"]);
    });

    it("renders every primitive and feature part in the React smoke app, from its entries", () => {
        const main = reactSmokeMain();
        expect(main).toContain('from "@fragiola/gantt-react"');
        for (const { subpath, factory } of FEATURES) {
            expect(main).toContain(
                `import { ${factory} } from "@fragiola/gantt-react/${subpath}";`,
            );
        }
        for (const part of [
            "Gantt.Root",
            "Gantt.Scale",
            "Gantt.ScaleRow",
            "Gantt.ScaleCell",
            "Gantt.Rows",
            "Gantt.Row",
            "Gantt.Cell",
            "Gantt.Toggle",
            "Gantt.TimelineCell",
            "Gantt.Bar",
            "Gantt.Progress",
            "Gantt.Links",
            "Gantt.Link",
            "Baseline",
            "ResizeHandle",
            "ProgressHandle",
            "LinkHandle",
            "DragPreview",
            "LinkPreview",
            "DropIndicator",
        ]) {
            expect(main).toContain(`<${part}`);
        }
    });

    it("renders every primitive and feature part in the Vue smoke app, from its entries", () => {
        const main = vueSmokeApp();
        expect(main).toContain('from "@fragiola/gantt-vue"');
        for (const { subpath, factory } of FEATURES) {
            expect(main).toContain(
                `import { ${factory} } from "@fragiola/gantt-vue/${subpath}";`,
            );
        }
        for (const part of [
            "Gantt.Root",
            "Gantt.Scale",
            "Gantt.ScaleRow",
            "Gantt.ScaleCell",
            "Gantt.Rows",
            "Gantt.Row",
            "Gantt.Cell",
            "Gantt.Toggle",
            "Gantt.TimelineCell",
            "Gantt.Bar",
            "Gantt.Progress",
            "Gantt.Links",
            "Gantt.Link",
            "Baseline",
            "ResizeHandle",
            "ProgressHandle",
            "LinkHandle",
            "DragPreview",
            "LinkPreview",
            "DropIndicator",
        ]) {
            expect(main).toContain(`<${part}`);
        }
    });

    it("imports the main entry and every feature entry in the smoke project", () => {
        const script = coreSmokeScript();
        expect(script).toContain('from "@fragiola/gantt"');
        expect(script).toContain("createGanttModel(");
        for (const { subpath, factory } of FEATURES) {
            expect(script).toContain(
                `import { ${factory} } from "@fragiola/gantt/${subpath}";`,
            );
        }
    });

    it("renders every directive in the Angular smoke app, from its entries", () => {
        const main = angularSmokeMain();
        expect(main).toContain('from "@fragiola/gantt-angular"');
        for (const { subpath, factory } of FEATURES) {
            expect(main).toContain(
                `import { ${factory} } from "@fragiola/gantt-angular/${subpath}";`,
            );
        }
        for (const part of [
            "[ganttRoot]",
            "ganttScale",
            "ganttScaleItem",
            "[ganttScaleRow]",
            "ganttScaleRowItem",
            "[ganttScaleCell]",
            "ganttRows",
            "ganttRowsItem",
            "ganttRow",
            "ganttCell",
            "ganttToggle",
            "ganttTimelineCell",
            "*ganttBar",
            "ganttProgress",
            "ganttLinks",
            "ganttLinksItem",
            "[ganttLink]",
            "*ganttBaseline",
            "[ganttResizeHandle]",
            "ganttProgressHandle",
            "[ganttLinkHandle]",
            "*ganttDragPreview",
            "*ganttLinkPreview",
            "*ganttDropIndicator",
            "[(selected)]",
        ]) {
            expect(main).toContain(part);
        }
    });
});
