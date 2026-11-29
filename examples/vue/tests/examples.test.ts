// Shaped like Calendar's (fragiola/calendar, examples/vue/tests/examples.test.ts), same author and
// licence.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import {
    collectFiles,
    type ExampleEntry,
    examplesApp,
    importsOf,
    listExampleSlugs,
    loadExamples,
} from "examples-shared/scripts/examples-lib";
import { beforeAll, describe, expect, it } from "vitest";
import {
    exportedNames,
    specifierNames,
} from "../../../scripts/exported-names.ts";

// The Vue side of the example contract (examples/react/tests/examples.test.ts is the React one):
// each example here is one of examples/react's, under the same id, in the manifest; it is
// single-file components (`index.vue` its entry) and `styles.ts`, imports only what a consumer can
// copy, assembles the chart itself in template slots, and keeps its classes in styles.ts, the React
// example's own (so both frameworks look the same). The kit is the React kit, importing the Vue
// package, its hooks written as composables.
//
// Vue may hold a subset of the examples while they are being ported: that every example exists in
// every framework is not checked here, but by `COMPLETE_FRAMEWORKS` (examples/shared/e2e/available.ts),
// whose specs fail for a missing example once Vue is listed there.

const APP = examplesApp("vue");
const REACT = examplesApp("react");
const EXAMPLES_DIR = APP.examplesDir;

/** What an example file may import, besides relative files inside examples/. */
const ALLOWED = [
    /^vue$/,
    // the adapter and its feature entries (`@fragiola/gantt-vue/drag`)
    /^@fragiola\/gantt-vue(?:\/[a-z-]+)?$/,
    /^@lucide\/vue$/,
    /^#\/components\/(ui|atoms)\/[a-z-]+$/,
    /^#\/lib\/cn$/,
];

/** Site files under examples/ that are not example code. */
const SITE_FILES = [/\.generated\.ts$/, /\.md$/, /\.css$/];

/** The kit: React's files, the same names. */
const KIT_FILES = ["data.ts", "format.ts", "model.ts", "theme.ts", "undo.ts"];

/** The kit's files written for Vue: React's are hooks, these their composables. */
const KIT_COMPOSABLES = ["model.ts", "theme.ts"];

function walk(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? walk(path) : [path];
    });
}

const read = (file: string) => readFileSync(file, "utf-8");

/** A React source as this app writes it: the Vue package for the React one. */
const forVue = (source: string) =>
    source.replaceAll("@fragiola/gantt-react", "@fragiola/gantt-vue");

/**
 * A React example's styles.ts as the Vue one must read: the Vue package's types, and the header
 * saying the SFCs read it (React's says `index.tsx`).
 */
const vueStyles = (source: string) =>
    forVue(source).replace("read by index.tsx", "read by the SFCs");

/** Where a `.vue` file styles itself instead of reading `styles.ts`. */
function inlineClasses(source: string): string[] {
    const template = source.slice(source.indexOf("<template>"));
    const found: string[] = [];
    for (const match of template.matchAll(/\sclass="[^"]*"/g)) {
        found.push(match[0].trim());
    }
    // a bound class holding a string literal (`:class="on ? 'a' : styles.b"`)
    for (const match of template.matchAll(/:class="([^"]*)"/g)) {
        if (/['`]/.test(match[1] ?? "")) found.push(match[0]);
    }
    for (const match of source.matchAll(/\bcn\(/g)) {
        found.push(source.slice(match.index, match.index + 40));
    }
    return found;
}

/** Where an example renders through a function instead of a template: `h(…)`, `render`. */
function renderFunctions(source: string): string[] {
    const script = source.includes("<template")
        ? source.slice(0, source.indexOf("<template"))
        : source;
    return [
        ...script.matchAll(/\bh\(|\brender\s*[:(]|\bdefineComponent\(/g),
    ].map((match) => script.slice(match.index, match.index + 30));
}

/**
 * The names a source imports (or re-exports) from @fragiola/gantt-vue, as the package exports
 * them (before any `as`). `opaque` when it also reaches the package in a way whose names cannot be
 * read: a namespace, a default or a dynamic import, a side-effect import.
 */
function kitImportsOfVue(source: string): { names: string[]; opaque: boolean } {
    const lists = [
        ...source.matchAll(
            /^\s*(?:import|export)\s+(?:type\s+)?\{([^}]*)\}\s*from\s*["']@fragiola\/gantt-vue["']/gm,
        ),
    ];
    const uses = importsOf(source).filter(
        (specifier) => specifier === "@fragiola/gantt-vue",
    );
    return {
        names: lists.flatMap(([, list = ""]) =>
            specifierNames(list, "before-as"),
        ),
        opaque: uses.length !== lists.length,
    };
}

let examples: ExampleEntry[] = [];

beforeAll(async () => {
    examples = await loadExamples(APP);
});

describe("the Vue examples", () => {
    const slugs = listExampleSlugs(APP);
    const reactSlugs = listExampleSlugs(REACT);

    it("are examples of examples/react, with the same ids, all in the manifest", () => {
        expect(slugs.length).toBeGreaterThan(0);
        expect(slugs.filter((slug) => !reactSlugs.includes(slug))).toEqual([]);
        expect(examples.map((example) => example.slug).sort()).toEqual(slugs);
    });

    it("are each a folder with its entry: index.vue and styles.ts", () => {
        const folders = readdirSync(EXAMPLES_DIR).filter(
            (name) =>
                !name.startsWith("_") &&
                statSync(join(EXAMPLES_DIR, name)).isDirectory(),
        );
        expect(folders.sort()).toEqual(slugs);
        for (const slug of slugs) {
            expect(
                statSync(join(EXAMPLES_DIR, slug, "styles.ts"), {
                    throwIfNoEntry: false,
                })?.isFile(),
                `${slug}/styles.ts`,
            ).toBe(true);
        }
    });

    it("import only what a consumer can copy", () => {
        const files = walk(EXAMPLES_DIR)
            .map((file) => relative(EXAMPLES_DIR, file))
            .filter(
                (file) => !SITE_FILES.some((pattern) => pattern.test(file)),
            );
        expect(files.length).toBeGreaterThan(0);
        for (const file of files) {
            for (const specifier of importsOf(read(join(EXAMPLES_DIR, file)))) {
                if (specifier.startsWith(".")) continue;
                expect(
                    ALLOWED.some((pattern) => pattern.test(specifier)),
                    `${file} imports "${specifier}"`,
                ).toBe(true);
            }
        }
    });

    it.each(slugs)(
        "%s shows in the code panel the files it is compiled from, index.vue first",
        (slug) => {
            const { files } = collectFiles(APP, slug);
            expect(files[0]).toBe(`${slug}/index.vue`);
            const example = examples.find((entry) => entry.slug === slug);
            expect(example?.files).toEqual(files);
            // every file of its folder is one it is compiled from
            const own = walk(join(EXAMPLES_DIR, slug)).map((file) =>
                relative(EXAMPLES_DIR, file),
            );
            expect(own.filter((file) => !files.includes(file))).toEqual([]);
        },
    );

    it.each(slugs)("%s renders <Gantt.Root> in index.vue", (slug) => {
        expect(read(join(EXAMPLES_DIR, slug, "index.vue"))).toMatch(
            /<Gantt\.Root\b/,
        );
    });

    it.each(slugs)(
        "%s keeps its classes in styles.ts, the React example's",
        (slug) => {
            const styles = join(EXAMPLES_DIR, slug, "styles.ts");
            expect(read(styles)).toBe(
                vueStyles(read(join(REACT.examplesDir, slug, "styles.ts"))),
            );
            for (const file of walk(join(EXAMPLES_DIR, slug))) {
                if (!file.endsWith(".vue")) continue;
                expect(
                    inlineClasses(read(file)),
                    relative(EXAMPLES_DIR, file),
                ).toEqual([]);
            }
        },
    );

    it("finds inline classes the styles.ts rule forbids", () => {
        const sfc = (template: string) =>
            `<script setup lang="ts"></script>\n<template>${template}</template>`;
        expect(inlineClasses(sfc('<div class="flex" />'))).toHaveLength(1);
        expect(
            inlineClasses(sfc(`<div :class="on ? 'a' : styles.b" />`)),
        ).toHaveLength(1);
        expect(
            inlineClasses(`const a = cn("x");\n${sfc("<div />")}`),
        ).toHaveLength(1);
        expect(
            inlineClasses(
                sfc(
                    '<div :class="styles.tab" /><p :class="styles.dot(state)" />',
                ),
            ),
        ).toEqual([]);
    });

    it("render through templates: no render function in an example", () => {
        for (const file of walk(EXAMPLES_DIR)) {
            if (
                !/\.(ts|vue)$/.test(file) ||
                SITE_FILES.some((p) => p.test(file))
            )
                continue;
            expect(
                renderFunctions(read(file)),
                relative(EXAMPLES_DIR, file),
            ).toEqual([]);
        }
    });

    it("finds the render functions the template rule forbids", () => {
        expect(renderFunctions('const row = () => h("div");')).toHaveLength(1);
        expect(
            renderFunctions("defineComponent({ setup() {} });"),
        ).toHaveLength(1);
        expect(
            renderFunctions(
                '<script setup lang="ts">\nconst a = 1;\n</script>\n<template #render="{ props }"></template>',
            ),
        ).toEqual([]);
    });

    it("use the app's API only: never engine.adapter (an adapter's side)", () => {
        for (const file of walk(EXAMPLES_DIR)) {
            if (!/\.(ts|vue)$/.test(file)) continue;
            expect(read(file), relative(EXAMPLES_DIR, file)).not.toMatch(
                /\.adapter\b/,
            );
        }
    });

    it("copy React's framework-free sibling modules (the Vue package for the React one)", () => {
        for (const slug of slugs) {
            for (const file of walk(join(REACT.examplesDir, slug))) {
                const name = relative(REACT.examplesDir, file);
                if (!name.endsWith(".ts") || name.endsWith("styles.ts")) {
                    continue;
                }
                const source = read(file);
                // a module of React code (a hook) has its Vue counterpart, not a copy
                if (/from "react"/.test(source)) continue;
                expect(read(join(EXAMPLES_DIR, name)), name).toBe(
                    forVue(source),
                );
            }
        }
    });
});

describe("the app", () => {
    // a Vue app installs one package: the Vue package brings the core and re-exports it
    const APP_ROOT = join(import.meta.dirname, "..");

    it("depends on @fragiola/gantt-vue only, and never imports @fragiola/gantt", () => {
        const manifest = read(join(APP_ROOT, "package.json"));
        expect(manifest).toContain('"@fragiola/gantt-vue"');
        expect(manifest).not.toContain('"@fragiola/gantt"');
        const files = ["src", "tests"]
            .flatMap((dir) => walk(join(APP_ROOT, dir)))
            .filter((file) => /\.(ts|vue)$/.test(file));
        expect(files.length).toBeGreaterThan(0);
        for (const file of files) {
            expect(
                importsOf(read(file)),
                relative(APP_ROOT, file),
            ).not.toContain("@fragiola/gantt");
        }
    });
});

describe("the kit", () => {
    it("holds React's files: its framework-free ones copied, its hooks as composables", () => {
        expect(readdirSync(join(EXAMPLES_DIR, "_kit")).sort()).toEqual(
            readdirSync(join(REACT.examplesDir, "_kit")).sort(),
        );
        expect(readdirSync(join(EXAMPLES_DIR, "_kit")).sort()).toEqual(
            [...KIT_FILES].sort(),
        );
        for (const file of KIT_FILES) {
            const mine = read(join(EXAMPLES_DIR, "_kit", file));
            const theirs = read(join(REACT.examplesDir, "_kit", file));
            if (KIT_COMPOSABLES.includes(file)) {
                expect(theirs, file).toMatch(/from "react"/);
                expect(mine, file).toMatch(/from "vue"/);
                // the same names: an example imports `useThemeRowHeight` in either framework
                expect(exportedNames(mine), file).toEqual(
                    exportedNames(theirs),
                );
            } else {
                expect(mine, file).toBe(forVue(theirs));
            }
        }
    });

    it("renders no Gantt primitive: the examples assemble the chart", () => {
        // the Vue package also re-exports the core, which _kit may use (undo.ts): a kit file
        // imports from it only names the core exports, never a primitive or a composable
        const coreNames = new Set(
            exportedNames(
                read(
                    join(
                        import.meta.dirname,
                        "../../../packages/core/src/index.ts",
                    ),
                ),
            ),
        );
        expect(coreNames.size).toBeGreaterThan(0);
        for (const file of KIT_FILES) {
            const imported = kitImportsOfVue(
                read(join(EXAMPLES_DIR, "_kit", file)),
            );
            expect(imported.opaque, `_kit/${file}`).toBe(false);
            expect(
                imported.names.filter((name) => !coreNames.has(name)),
                `_kit/${file}`,
            ).toEqual([]);
        }
    });
});
