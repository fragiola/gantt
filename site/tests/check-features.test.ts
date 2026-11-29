import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
    FEATURES,
    type FeatureMarkers,
    featureLeaks,
    mainEntryOf,
    mapSources,
    markersOf,
    ownedNames,
    sharedEntriesOf,
} from "../../scripts/check-features.ts";

// `pnpm build` runs scripts/check-features.ts over every package's built main entry: it fails when
// one ships a feature's code. These pin the check itself on planted builds,
// with a planted feature.

/** A planted feature, as its built factory would name its keys. */
const SELECTION: FeatureMarkers = {
    subpath: "selection",
    markers: markersOf({
        commands: { "selection.set": {}, "selection.clear": {} },
        queries: { "selected-task-ids": {} },
        questions: { "task-selected": {} },
    }),
};

/** A build of named files, as the guard reads a `dist`. */
const built = (files: Record<string, string>) => (name: string) => files[name];

describe("the features' bundle guard", () => {
    it("guards every feature, each its subpath and factory", () => {
        expect(FEATURES).toEqual([
            { subpath: "selection", factory: "selection" },
            { subpath: "drag", factory: "drag" },
            { subpath: "linking", factory: "linking" },
            { subpath: "zoom", factory: "zoom" },
            { subpath: "working-time", factory: "workingTime" },
            { subpath: "scheduling", factory: "scheduling" },
            { subpath: "critical-path", factory: "criticalPath" },
            { subpath: "baselines", factory: "baselines" },
            { subpath: "reorder", factory: "reorder" },
        ]);
    });

    it("fails a planted import of each feature: its entry, or a source of its folder", () => {
        for (const { subpath } of FEATURES) {
            const feature = { subpath, markers: [] };
            const read = built({
                "index.js": `import { f } from "@fragiola/gantt/${subpath}";\nimport { g } from "./shared-1.js";\nexport { f, g };`,
                "shared-1.js": "export const g = 1;",
            });
            const maps = built({
                "shared-1.js": JSON.stringify({
                    sources: [`../src/${subpath}/index.ts`],
                }),
            });
            expect(featureLeaks("index.js", read, [feature], maps)).toEqual([
                `index.js: imports the ${subpath} entry`,
                `shared-1.js: ${subpath}'s ../src/${subpath}/index.ts`,
            ]);
        }
    });

    it("reads a feature's markers: its command, get and is keys", () => {
        expect(SELECTION.markers).toEqual([
            "selection.set",
            "selection.clear",
            "selected-task-ids",
            "task-selected",
        ]);
        expect(markersOf({})).toEqual([]);
    });

    it("passes a main entry, and its chunks, holding no feature's marker", () => {
        const read = built({
            "index.js": 'import { a } from "./shared-1.js";\nexport { a };',
            "shared-1.js": 'export const a = "event.move";',
        });
        expect(featureLeaks("index.js", read, [SELECTION])).toEqual([]);
    });

    it("fails a planted import: a chunk of the main entry holding a feature's marker", () => {
        const read = built({
            "index.js": 'import { s } from "./shared-1.js";\nexport { s };',
            "shared-1.js": "export const s = { 'selection.set': 1 };",
        });
        expect(featureLeaks("index.js", read, [SELECTION])).toEqual([
            `shared-1.js: selection's "selection.set"`,
        ]);
    });

    it("fails a main entry that imports a feature's entry point", () => {
        const read = built({
            "index.js":
                'export { selection } from "@fragiola/gantt/selection";',
        });
        expect(featureLeaks("index.js", read, [SELECTION])).toEqual([
            "index.js: imports the selection entry",
        ]);
    });

    it("ignores a feature's own entry, which the main entry does not import", () => {
        const read = built({
            "index.js": "export const core = 1;",
            "selection.js": 'export const keys = ["selection.set"];',
        });
        expect(featureLeaks("index.js", read, [SELECTION])).toEqual([]);
    });

    it("leaves out the names the core's FEATURE_KEYS table owns, and reads a list of commands", () => {
        const owned = ownedNames({
            baselines: {
                commands: ["task.set-baseline"],
                get: [],
                is: ["task-has-baseline"],
            },
        });
        expect(
            markersOf(
                {
                    commands: [
                        { name: "task.set-baseline" },
                        { name: "baseline.own" },
                    ],
                    get: { "baseline-bar-by": () => 1 },
                    is: { "task-has-baseline": () => true },
                },
                owned,
            ),
        ).toEqual(["baseline.own", "baseline-bar-by"]);
    });

    it("fails a main entry whose source map names a source of a feature's folder", () => {
        const read = built({
            "index.js": 'import { s } from "./shared-1.js";\nexport { s };',
            "shared-1.js": "export const s = 1;",
        });
        const maps = built({
            "shared-1.js": JSON.stringify({
                sources: [
                    "../src/model/gantt-model.ts",
                    "../src/selection/selection.ts",
                ],
            }),
        });
        expect(featureLeaks("index.js", read, [SELECTION], maps)).toEqual([
            "shared-1.js: selection's ../src/selection/selection.ts",
        ]);
        expect(mapSources(undefined)).toEqual([]);
    });

    it("finds no main entry where nothing was built", () => {
        expect(mainEntryOf("/nowhere", "@fragiola/gantt")).toBeUndefined();
    });

    it("fails an Angular bundle whose source map names a source of a feature's entry point folder", () => {
        const read = built({
            "fragiola-gantt-angular-internal.mjs": "export const s = 1;",
        });
        const maps = built({
            "fragiola-gantt-angular-internal.mjs": JSON.stringify({
                sources: [
                    "../../internal/utils/part.ts",
                    "../../selection/directives/selection.directive.ts",
                ],
            }),
        });
        expect(
            featureLeaks(
                "fragiola-gantt-angular-internal.mjs",
                read,
                [SELECTION],
                maps,
            ),
        ).toEqual([
            "fragiola-gantt-angular-internal.mjs: selection's ../../selection/directives/selection.directive.ts",
        ]);
    });

    it("guards an Angular package's internal entry with its main entry: every app ships both", () => {
        const dist = mkdtempSync(join(tmpdir(), "gantt-guard-"));
        try {
            mkdirSync(join(dist, "fesm2022"));
            writeFileSync(
                join(dist, "fesm2022/fragiola-gantt-angular.mjs"),
                "",
            );
            expect(sharedEntriesOf(dist, "@fragiola/gantt-angular")).toEqual([
                "fesm2022/fragiola-gantt-angular.mjs",
            ]);
            writeFileSync(
                join(dist, "fesm2022/fragiola-gantt-angular-internal.mjs"),
                "",
            );
            expect(sharedEntriesOf(dist, "@fragiola/gantt-angular")).toEqual([
                "fesm2022/fragiola-gantt-angular.mjs",
                "fesm2022/fragiola-gantt-angular-internal.mjs",
            ]);
            expect(sharedEntriesOf("/nowhere", "@fragiola/gantt")).toEqual([]);
        } finally {
            rmSync(dist, { recursive: true, force: true });
        }
    });
});
