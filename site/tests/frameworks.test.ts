// From Calendar (fragiola/calendar, site/tests/frameworks.test.ts, itself Tree's), same author and
// licence.

import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
    type ExamplesApp,
    examplesApp,
} from "../../examples/shared/scripts/examples-lib.ts";
import type { Framework } from "../../examples/shared/src/framework.ts";
import { validateExport } from "../contract.ts";
import {
    buildExamplesConfig,
    buildManifests,
    DOCS_DIR,
    embedBuilds,
    frameworksOf,
    readProject,
} from "../sources.ts";

// The export handles any number of frameworks (the gantt ships React, Vue and Angular): one
// manifest and one embed per framework of project.json, each from its own app. A fake
// Vue app (two examples) stands in for a framework that ships a subset.

let dirs: string[] = [];
afterEach(() => {
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
    dirs = [];
});

function temp(prefix: string): string {
    const dir = mkdtempSync(join(tmpdir(), prefix));
    dirs.push(dir);
    return dir;
}

/** A Vue app of two examples only: a framework may ship a subset. */
function fakeVueApp(): ExamplesApp {
    const app = examplesApp("vue", temp("examples-vue-"));
    for (const slug of ["getting-started", "zoom"]) {
        mkdirSync(join(app.examplesDir, slug), { recursive: true });
        writeFileSync(
            join(app.examplesDir, slug, "index.vue"),
            '<script setup lang="ts">\nimport { Gantt } from "@fragiola/gantt-vue";\n</script>\n',
        );
    }
    return app;
}

/** An Angular app of one example only. */
function fakeAngularApp(): ExamplesApp {
    const app = examplesApp("angular", temp("examples-angular-"));
    mkdirSync(join(app.examplesDir, "getting-started"), { recursive: true });
    writeFileSync(
        join(app.examplesDir, "getting-started", "index.ts"),
        'import { GANTT } from "@fragiola/gantt-angular";\n',
    );
    return app;
}

const appOf =
    (vue: ExamplesApp, angular?: ExamplesApp) => (framework: Framework) =>
        framework === "vue"
            ? vue
            : framework === "angular" && angular
              ? angular
              : examplesApp(framework);

describe("the frameworks of project.json", () => {
    it("are known frameworks; an unknown one throws", () => {
        // another framework is one more app and one more name; React the default
        expect(frameworksOf(readProject())).toEqual([
            "react",
            "vue",
            "angular",
        ]);
        expect(readProject().defaultFramework).toBe("react");
        expect(frameworksOf({ frameworks: ["react", "vue"] })).toEqual([
            "react",
            "vue",
        ]);
        expect(() => frameworksOf({ frameworks: ["svelte"] })).toThrow(
            /framework "svelte"/,
        );
    });

    it("each get an embed under <base>/embed/<framework>/ and <out>/embed/<framework>", () => {
        expect(
            embedBuilds(["react", "vue", "angular"], "/gantt", "/out"),
        ).toEqual([
            {
                framework: "react",
                package: "examples-react",
                base: "/gantt/embed/react/",
                dir: "/out/embed/react",
            },
            {
                framework: "vue",
                package: "examples-vue",
                base: "/gantt/embed/vue/",
                dir: "/out/embed/vue",
            },
            {
                framework: "angular",
                package: "examples-angular",
                base: "/gantt/embed/angular/",
                dir: "/out/embed/angular",
            },
        ]);
    });

    it("each get a manifest built from their own app", async () => {
        const manifests = await buildManifests(
            ["react", "vue"],
            appOf(fakeVueApp()),
        );
        expect([...manifests.keys()]).toEqual(["react", "vue"]);
        const vue = manifests.get("vue");
        expect(vue?.examples.map((e) => e.id)).toEqual([
            "getting-started",
            "zoom",
        ]);
        expect(vue?.examples[0]?.files).toEqual(["getting-started/index.vue"]);
        expect(vue?.examples[0]?.packages).toEqual(["@fragiola/gantt-vue"]);
        expect(manifests.get("react")?.examples.length ?? 0).toBeGreaterThan(2);
    });

    it("ship every example in Vue, each with its own files and the Vue package", async () => {
        const manifests = await buildManifests(["react", "vue"]);
        const react = manifests.get("react")?.examples ?? [];
        const vue = manifests.get("vue")?.examples ?? [];
        expect(vue.map((e) => e.id)).toEqual(react.map((e) => e.id));
        for (const example of vue) {
            expect(example.files[0], example.id).toBe(
                `${example.id}/index.vue`,
            );
            expect(example.packages, example.id).toContain(
                "@fragiola/gantt-vue",
            );
            expect(example.packages, example.id).not.toContain(
                "@fragiola/gantt-react",
            );
        }
    });

    it("ship every example in Angular, each with its own files and the Angular package", async () => {
        const manifests = await buildManifests(["react", "angular"]);
        const react = manifests.get("react")?.examples ?? [];
        const angular = manifests.get("angular")?.examples ?? [];
        expect(angular.map((e) => e.id)).toEqual(react.map((e) => e.id));
        for (const example of angular) {
            expect(example.files[0], example.id).toBe(`${example.id}/index.ts`);
            expect(example.packages, example.id).toContain(
                "@fragiola/gantt-angular",
            );
            expect(example.packages, example.id).not.toContain(
                "@fragiola/gantt-react",
            );
        }
    });

    it("validate as an export with several frameworks, each embed checked on its own", async () => {
        const out = temp("site-export-");
        const base = "/gantt";
        const frameworks: Framework[] = ["react", "vue", "angular"];
        const project = { ...readProject(), frameworks };
        const manifests = await buildManifests(
            frameworks,
            appOf(fakeVueApp(), fakeAngularApp()),
        );
        cpSync(DOCS_DIR, join(out, "docs"), { recursive: true });
        const json = (value: unknown) => `${JSON.stringify(value, null, 4)}\n`;
        writeFileSync(join(out, "project.json"), json(project));
        writeFileSync(join(out, "examples.json"), json(buildExamplesConfig()));
        for (const embed of embedBuilds(frameworks, base, out)) {
            mkdirSync(embed.dir, { recursive: true });
            // the vue embed forgets noindex: only it is reported
            const robots =
                embed.framework !== "vue"
                    ? '<meta name="robots" content="noindex">'
                    : "";
            writeFileSync(
                join(embed.dir, "index.html"),
                `<!doctype html>\n<html>\n<head>${robots}\n<script type="module" src="${embed.base}assets/index.js"></script>\n</head>\n</html>\n`,
            );
            writeFileSync(
                join(embed.dir, "manifest.json"),
                json(manifests.get(embed.framework)),
            );
        }
        const problems = validateExport(out, base);
        expect(problems.filter((p) => /embed\/react\//.test(p))).toEqual([]);
        expect(problems).toEqual([
            expect.stringMatching(
                /^embed\/vue\/index\.html:3: needs <meta name="robots"/,
            ),
        ]);
    });
});
