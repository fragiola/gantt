// Fails when a package cannot be published as it is. Run by `pnpm check:package`, after the
// packages built. Shaped like Calendar's (fragiola/calendar, scripts/check-package.ts, itself from
// Dockable), same author and licence; the adapters' smoke apps arrive with their Epics. Each package
// is packed with pnpm, which applies `publishConfig` as the publish does, then:
//
// - its packed `exports` (from `publishConfig.exports`) are the repo's `exports` without the source
//   condition, and use only the `types`, `import` and `default` conditions, with targets in `dist`;
// - publint (strict) and attw (`esm-only` profile) pass on the tarball;
// - the core's tarball exports every feature's subpath (`FEATURES` of `check-features.ts`), their
//   `types` and `import` targets packed;
// - the core's tarball installs in a scratch project outside the workspace, where Node imports its
//   main entry and every feature entry, and loads a model with every feature and its engine;
// - the React tarball installs in a scratch Vite + React app outside the workspace (the core's
//   tarball standing in for its dependency), which imports every entry, renders a chart of every
//   primitive and feature part typed by a registry, typechecks strictly (the published declarations
//   included) and builds;
// - the Vue tarball installs in a scratch Vite + Vue app of single-file components (the core's
//   tarball standing in for its dependency), which imports every entry, renders a chart of every
//   primitive and feature part through `typedGantt` (a registry, `v-model:selected`, the scoped
//   slots), is checked by vue-tsc on TypeScript 6 (the published declarations included) and builds;
// - the Angular tarball installs in a scratch zoneless Vite + Angular app of standalone components
//   (@analogjs/vite-plugin-angular; the core's tarball standing in for its dependency), which
//   imports every entry, renders a chart of every directive (the typed root, `[(selected)]`, the
//   templates' contexts, every feature's directives), is checked by ngc with strict templates on
//   TypeScript 6 (the published declarations included) and builds.
//
// A package other than these fails until its Epic lists it here with its smoke app.
import { execFileSync } from "node:child_process";
import {
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FEATURES } from "./check-features.ts";
import { SOURCE_CONDITION } from "./source-condition.ts";

const root = join(import.meta.dirname, "..");

/** The only conditions a published `exports` may use: ESM, with its types. */
const PUBLISHED_CONDITIONS = ["types", "import", "default"];

/**
 * What is wrong with published `exports`: a condition other than `types`, `import` and `default`
 * (a source condition, `development`, …), or a target outside `dist`.
 */
export function exportProblems(exports: unknown, path = "exports"): string[] {
    if (typeof exports === "string") {
        return exports.startsWith("./dist/") || exports === "./package.json"
            ? []
            : [`${path}: "${exports}" is not in dist`];
    }
    if (exports === null || typeof exports !== "object") {
        return [`${path}: not a string or an object`];
    }
    return Object.entries(exports).flatMap(([key, value]) => [
        ...(key.startsWith(".") || PUBLISHED_CONDITIONS.includes(key)
            ? []
            : [`${path}: the "${key}" condition is published`]),
        ...exportProblems(value, `${path}["${key}"]`),
    ]);
}

/** `exports` without the source condition, at any depth (key order kept: it is the priority). */
export function withoutSource(exports: unknown): unknown {
    if (exports === null || typeof exports !== "object") return exports;
    return Object.fromEntries(
        Object.entries(exports)
            .filter(([key]) => key !== SOURCE_CONDITION)
            .map(([key, value]) => [key, withoutSource(value)]),
    );
}

/** Whether the published `exports` are the repo's `exports` without the source condition. */
export function publishedExportsProblems(
    exports: unknown,
    published: unknown,
): string[] {
    const expected = JSON.stringify(withoutSource(exports));
    const actual = JSON.stringify(published);
    return expected === actual
        ? []
        : [`published exports ${actual} are not the exports ${expected}`];
}

/** The features a packed manifest does not export, or exports with a target not packed. */
export function featureExportProblems(
    exports: unknown,
    subpaths: readonly string[],
    files: ReadonlySet<string>,
): string[] {
    const map = (exports ?? {}) as Record<string, unknown>;
    return subpaths.flatMap((subpath) => {
        const entry = map[`./${subpath}`] as
            | Record<string, unknown>
            | undefined;
        if (entry === undefined || typeof entry !== "object") {
            return [`exports: no "./${subpath}" (the ${subpath} feature)`];
        }
        return (["types", "import"] as const).flatMap((condition) => {
            const target = entry[condition];
            return typeof target === "string" && files.has(target)
                ? []
                : [
                      `exports["./${subpath}"].${condition}: ${String(target)} is not packed`,
                  ];
        });
    });
}

/** The packages/ directories this check does not know yet (an adapter before its smoke app). */
export function unlistedPackages(dirs: readonly string[]): string[] {
    return dirs.filter(
        (dir) => !["core", "react", "vue", "angular"].includes(dir),
    );
}

function run(command: string, args: string[], cwd: string): void {
    execFileSync(command, args, { cwd, stdio: "inherit" });
}

/** `pnpm pack` of `packages/<name>` into `dir`; returns the tarball's path. */
function pack(name: string, dir: string): string {
    const output = execFileSync(
        "pnpm",
        ["pack", "--pack-destination", dir, "--json"],
        { cwd: join(root, "packages", name), encoding: "utf8" },
    );
    return (JSON.parse(output) as { filename: string }).filename;
}

function packedManifest(tarball: string): { name: string; exports?: unknown } {
    return JSON.parse(
        execFileSync("tar", ["-xOzf", tarball, "package/package.json"], {
            encoding: "utf8",
        }),
    );
}

/** The files of a tarball, as `./path` relative to the package. */
function tarballFiles(tarball: string): Set<string> {
    return new Set(
        execFileSync("tar", ["-tzf", tarball], { encoding: "utf8" })
            .split("\n")
            .filter((line) => line.startsWith("package/"))
            .map((line) => `./${line.slice("package/".length)}`),
    );
}

function lint(name: string, tarball: string): string[] {
    const manifest = packedManifest(tarball);
    const repo = JSON.parse(
        readFileSync(join(root, "packages", name, "package.json"), "utf8"),
    ) as { exports?: unknown };
    const problems = [
        ...exportProblems(manifest.exports),
        ...publishedExportsProblems(repo.exports, manifest.exports),
        ...featureExportProblems(
            manifest.exports,
            FEATURES.map((feature) => feature.subpath),
            tarballFiles(tarball),
        ),
    ].map((problem) => `${manifest.name}: ${problem}`);
    run("pnpm", ["exec", "publint", tarball, "--strict"], root);
    run("pnpm", ["exec", "attw", tarball, "--profile", "esm-only"], root);
    return problems;
}

/** The scratch project's script: the main entry and every feature entry import, and a model loads with every feature. */
export function coreSmokeScript(): string {
    const imports = FEATURES.map(
        ({ subpath, factory }) =>
            `import { ${factory} } from "@fragiola/gantt/${subpath}";`,
    );
    return `${['import { createGanttEngine, createGanttModel } from "@fragiola/gantt";', ...imports].join("\n")}
const features = [${FEATURES.map(({ factory }) => `${factory}()`).join(", ")}];
const model = createGanttModel(
    {
        version: 1,
        tasks: [
            { id: "a", type: "task", start: "2026-12-01", end: "2026-12-03" },
            { id: "b", type: "task", start: "2026-12-03", end: "2026-12-04", kind: "phase" },
        ],
        links: [{ id: "l", fromTaskId: "a", toTaskId: "b", type: "finish-to-start" }],
    },
    { features },
);
const engine = createGanttEngine(model);
if (model.get("rows").length !== 2 || !engine.get("window")) throw new Error("the smoke model has no rows");
console.log("smoke: the core loads with " + features.length + " features");
`;
}

/** Installs the core's tarball in a scratch project outside the workspace and runs the script. */
function coreSmoke(tarball: string): void {
    const app = mkdtempSync(join(tmpdir(), "gantt-smoke-core-"));
    try {
        writeFileSync(
            join(app, "package.json"),
            JSON.stringify({
                name: "smoke",
                private: true,
                type: "module",
                dependencies: { "@fragiola/gantt": `file:${tarball}` },
            }),
        );
        writeFileSync(join(app, "smoke.js"), coreSmokeScript());
        writeFileSync(join(app, "pnpm-workspace.yaml"), "packages: []\n");
        run("pnpm", ["install", "--no-frozen-lockfile"], app);
        run("node", ["smoke.js"], app);
    } finally {
        rmSync(app, { recursive: true, force: true, maxRetries: 5 });
    }
}

/**
 * The React smoke app's main module: everything from the React package (the core included), each
 * feature from its entry, a registry narrowing the tasks' data, every primitive and feature part.
 */
export function reactSmokeMain(): string {
    const imports = FEATURES.map(
        ({ subpath, factory }) =>
            `import { ${factory} } from "@fragiola/gantt-react/${subpath}";`,
    );
    return `import {
    createGanttModel,
    Gantt,
    type GanttTypes,
    useGanttRef,
    useGanttValue,
} from "@fragiola/gantt-react";
import { Baseline } from "@fragiola/gantt-react/baselines";
import { DragPreview, ProgressHandle, ResizeHandle } from "@fragiola/gantt-react/drag";
import { LinkHandle, LinkPreview } from "@fragiola/gantt-react/linking";
import { DropIndicator } from "@fragiola/gantt-react/reorder";
${imports.join("\n")}
import { createRoot } from "react-dom/client";

interface Types extends GanttTypes {
    readonly kinds: { phase: { owner: string } };
}

const features = [${FEATURES.map(({ factory }) => `${factory}()`).join(", ")}] as const;
const model = createGanttModel<Types, typeof features>(
    {
        version: 1,
        tasks: [
            { id: "a", type: "task", start: "2026-12-01", end: "2026-12-03", kind: "phase", data: { owner: "ana" } },
            { id: "b", type: "task", start: "2026-12-03", end: "2026-12-04", kind: "phase" },
        ],
        links: [{ id: "l", fromTaskId: "a", toTaskId: "b", type: "finish-to-start" }],
    },
    { features },
);

function Level() {
    const level = useGanttValue((m: typeof model) => m.get("zoom-level").level);
    return <output>{level}</output>;
}

function App() {
    const gantt = useGanttRef<Types, typeof features>();
    return (
        <Gantt.Root model={model} ganttRef={gantt} selected={[]} aria-label="Plan" style={{ height: 400 }}>
            <Level />
            <Gantt.Scale>
                {(_row, index) => (
                    <Gantt.ScaleRow index={index}>
                        {(cell) => <Gantt.ScaleCell cell={cell}>{cell.parts.map((p) => p.value).join("")}</Gantt.ScaleCell>}
                    </Gantt.ScaleRow>
                )}
            </Gantt.Scale>
            <Gantt.Rows<Types>>
                {(task) => (
                    <Gantt.Row<Types> className={(state) => (state.selected ? "selected" : undefined)}>
                        <Gantt.Cell>
                            <Gantt.Toggle />
                            {task.kind === "phase" ? task.data?.owner : task.id}
                        </Gantt.Cell>
                        <Gantt.TimelineCell>
                            <Baseline />
                            <Gantt.Bar render={(props, state) => <div {...props} title={String(state.width)} />}>
                                <Gantt.Progress />
                                <ResizeHandle edge="start" />
                                <ResizeHandle edge="end" />
                                <ProgressHandle />
                                <LinkHandle end="finish" />
                            </Gantt.Bar>
                        </Gantt.TimelineCell>
                    </Gantt.Row>
                )}
            </Gantt.Rows>
            <Gantt.Links>{(linkId) => <Gantt.Link linkId={linkId} />}</Gantt.Links>
            <DragPreview>{({ preview }) => preview.start}</DragPreview>
            <LinkPreview />
            <DropIndicator />
        </Gantt.Root>
    );
}

createRoot(document.getElementById("root") as HTMLElement).render(<App />);
`;
}

/** The React smoke app's pins: the React package's own (its peers and its tools, exact). */
function reactPins(): Record<string, string> {
    return (
        JSON.parse(
            readFileSync(join(root, "packages/react/package.json"), "utf8"),
        ) as { devDependencies: Record<string, string> }
    ).devDependencies;
}

/** Installs the React tarball in a scratch Vite + React app, typechecks it and builds it. */
function reactSmoke(core: string, react: string): void {
    const app = mkdtempSync(join(tmpdir(), "gantt-smoke-react-"));
    const pin = reactPins();
    try {
        const manifest = {
            name: "gantt-smoke-react",
            private: true,
            type: "module",
            dependencies: {
                "@fragiola/gantt-react": `file:${react}`,
                react: pin.react,
                "react-dom": pin["react-dom"],
            },
            devDependencies: {
                "@types/react": pin["@types/react"],
                "@types/react-dom": pin["@types/react-dom"],
                typescript: pin.typescript,
                vite: pin.vite,
            },
        };
        writeFileSync(join(app, "package.json"), JSON.stringify(manifest));
        // the React tarball depends on the core at its own version, which the registry does not
        // have: the packed core stands in for it (and the file keeps the app out of any workspace)
        writeFileSync(
            join(app, "pnpm-workspace.yaml"),
            `overrides:\n  "@fragiola/gantt": "file:${core}"\n`,
        );
        writeFileSync(
            join(app, "index.html"),
            '<!doctype html>\n<html lang="en">\n<body>\n<div id="root"></div>\n<script type="module" src="/src/main.tsx"></script>\n</body>\n</html>\n',
        );
        // strict, with the published declarations checked too (no skipLibCheck)
        writeFileSync(
            join(app, "tsconfig.json"),
            JSON.stringify({
                compilerOptions: {
                    target: "ES2022",
                    lib: ["ES2022", "DOM", "DOM.Iterable"],
                    module: "ESNext",
                    moduleResolution: "bundler",
                    jsx: "react-jsx",
                    strict: true,
                    noUncheckedIndexedAccess: true,
                    verbatimModuleSyntax: true,
                    noEmit: true,
                    types: [],
                },
                include: ["src"],
            }),
        );
        mkdirSync(join(app, "src"));
        writeFileSync(join(app, "src/main.tsx"), reactSmokeMain());
        run("pnpm", ["install", "--no-frozen-lockfile"], app);
        run("pnpm", ["exec", "tsc", "--noEmit"], app);
        run("pnpm", ["exec", "vite", "build", "--logLevel", "warn"], app);
        console.log(
            "check-package: react: the smoke app typechecks and builds",
        );
    } finally {
        rmSync(app, { recursive: true, force: true, maxRetries: 5 });
    }
}

/**
 * The Vue smoke app's single-file component: everything from the Vue package (the core included),
 * each feature from its entry, `typedGantt` over a registry and the features, every primitive and
 * feature part, `v-model:selected`, the scoped slots and a `#render` slot; and the plain
 * `Gantt.Root`, its features inferred from `:features` (`v-model:selected` with no `typedGantt`).
 */
export function vueSmokeApp(): string {
    const imports = FEATURES.map(
        ({ subpath, factory }) =>
            `import { ${factory} } from "@fragiola/gantt-vue/${subpath}";`,
    );
    return `<script setup lang="ts">
import {
    createGanttModel,
    Gantt as Plain,
    type GanttTypes,
    typedGantt,
    useGanttRef,
} from "@fragiola/gantt-vue";
import { Baseline } from "@fragiola/gantt-vue/baselines";
import { DragPreview, ProgressHandle, ResizeHandle } from "@fragiola/gantt-vue/drag";
import { LinkHandle, LinkPreview } from "@fragiola/gantt-vue/linking";
import { DropIndicator } from "@fragiola/gantt-vue/reorder";
${imports.join("\n")}
import { ref } from "vue";
import Level from "./level.vue";

interface Types extends GanttTypes {
    readonly kinds: { phase: { owner: string } };
}

const features = [${FEATURES.map(({ factory }) => `${factory}()`).join(", ")}] as const;
const model = createGanttModel<Types, typeof features>(
    {
        version: 1,
        tasks: [
            { id: "a", type: "task", start: "2026-12-01", end: "2026-12-03", kind: "phase", data: { owner: "ana" } },
            { id: "b", type: "task", start: "2026-12-03", end: "2026-12-04", kind: "phase" },
        ],
        links: [{ id: "l", fromTaskId: "a", toTaskId: "b", type: "finish-to-start" }],
    },
    { features },
);
const Gantt = typedGantt<Types, typeof features>();
const gantt = useGanttRef<Types, typeof features>();
const selected = ref<readonly string[]>([]);
</script>

<template>
    <Gantt.Root :model="model" :gantt-ref="gantt" v-model:selected="selected" aria-label="Plan" style="height: 400px">
        <Level />
        <Gantt.Scale v-slot="{ index }">
            <Gantt.ScaleRow :index="index" v-slot="{ cell }">
                <Gantt.ScaleCell :cell="cell">{{ cell.parts.map((p) => p.value).join("") }}</Gantt.ScaleCell>
            </Gantt.ScaleRow>
        </Gantt.Scale>
        <Gantt.Rows v-slot="{ task }">
            <Gantt.Row v-slot="{ selected: on }" :class="{ selected: false }">
                <Gantt.Cell>
                    <Gantt.Toggle />
                    {{ task.kind === "phase" ? task.data?.owner : task.id }}{{ on ? "*" : "" }}
                </Gantt.Cell>
                <Gantt.TimelineCell>
                    <Baseline />
                    <Gantt.Bar>
                        <template #render="{ props, state, children }">
                            <div v-bind="props" :title="String(state.width)"><component :is="children" /></div>
                        </template>
                        <Gantt.Progress />
                        <ResizeHandle edge="start" />
                        <ResizeHandle edge="end" />
                        <ProgressHandle />
                        <LinkHandle end="finish" />
                    </Gantt.Bar>
                </Gantt.TimelineCell>
            </Gantt.Row>
        </Gantt.Rows>
        <Gantt.Links v-slot="{ linkId }">
            <Gantt.Link :link-id="linkId" />
        </Gantt.Links>
        <DragPreview v-slot="{ preview }">{{ preview.start }}</DragPreview>
        <LinkPreview />
        <DropIndicator />
    </Gantt.Root>
    <Plain.Root :features="features" :default-document="{ version: 1, tasks: [] }" v-model:selected="selected" aria-label="Plain" />
</template>
`;
}

/** The Vue smoke app's composable reader: `useGanttValue` typed by the model's features. */
const VUE_SMOKE_LEVEL = `<script setup lang="ts">
import { type GanttModel, useGanttValue } from "@fragiola/gantt-vue";
import type { zoom } from "@fragiola/gantt-vue/zoom";

const level = useGanttValue(
    (m: GanttModel<never, readonly [ReturnType<typeof zoom>]>) => m.get("zoom-level").level,
);
</script>

<template>
    <output>{{ level }}</output>
</template>
`;

/** The Vue smoke app's pins: the Vue package's own, and examples/vue's Vite plugin. */
function vuePins(): Record<string, string> {
    const read = (path: string) =>
        (
            JSON.parse(readFileSync(join(root, path), "utf8")) as {
                devDependencies: Record<string, string>;
            }
        ).devDependencies;
    return {
        ...read("packages/vue/package.json"),
        "@vitejs/plugin-vue": read("examples/vue/package.json")[
            "@vitejs/plugin-vue"
        ] as string,
    };
}

/**
 * Installs the Vue tarball in a scratch Vite + Vue app, checks its templates with vue-tsc
 * (TypeScript 6: vue-tsc does not run on TypeScript 7 yet) and builds it.
 */
function vueSmoke(core: string, vue: string): void {
    const app = mkdtempSync(join(tmpdir(), "gantt-smoke-vue-"));
    const pin = vuePins();
    try {
        const manifest = {
            name: "gantt-smoke-vue",
            private: true,
            type: "module",
            dependencies: {
                "@fragiola/gantt-vue": `file:${vue}`,
                vue: pin.vue,
            },
            devDependencies: {
                "@vitejs/plugin-vue": pin["@vitejs/plugin-vue"],
                typescript: pin.typescript,
                vite: pin.vite,
                "vue-tsc": pin["vue-tsc"],
            },
        };
        writeFileSync(join(app, "package.json"), JSON.stringify(manifest));
        writeFileSync(
            join(app, "pnpm-workspace.yaml"),
            `overrides:\n  "@fragiola/gantt": "file:${core}"\n`,
        );
        writeFileSync(
            join(app, "vite.config.js"),
            'import vue from "@vitejs/plugin-vue";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({ plugins: [vue()] });\n',
        );
        writeFileSync(
            join(app, "index.html"),
            '<!doctype html>\n<html lang="en">\n<body>\n<div id="root"></div>\n<script type="module" src="/src/main.ts"></script>\n</body>\n</html>\n',
        );
        writeFileSync(
            join(app, "tsconfig.json"),
            JSON.stringify({
                compilerOptions: {
                    target: "ES2022",
                    lib: ["ES2022", "DOM", "DOM.Iterable"],
                    module: "ESNext",
                    moduleResolution: "bundler",
                    jsx: "preserve",
                    strict: true,
                    noUncheckedIndexedAccess: true,
                    verbatimModuleSyntax: true,
                    noEmit: true,
                    types: [],
                },
                include: ["src/**/*.ts", "src/**/*.vue"],
            }),
        );
        mkdirSync(join(app, "src"));
        writeFileSync(
            join(app, "src/main.ts"),
            'import { createApp } from "vue";\nimport App from "./app.vue";\n\ncreateApp(App).mount("#root");\n',
        );
        writeFileSync(join(app, "src/app.vue"), vueSmokeApp());
        writeFileSync(join(app, "src/level.vue"), VUE_SMOKE_LEVEL);
        writeFileSync(
            join(app, "src/shims.d.ts"),
            'declare module "*.vue" {\n    import type { DefineComponent } from "vue";\n    const component: DefineComponent;\n    export default component;\n}\n',
        );
        run("pnpm", ["install", "--no-frozen-lockfile"], app);
        run("pnpm", ["exec", "vue-tsc", "--noEmit"], app);
        run("pnpm", ["exec", "vite", "build", "--logLevel", "warn"], app);
        console.log("check-package: vue: the smoke app typechecks and builds");
    } finally {
        rmSync(app, { recursive: true, force: true, maxRetries: 5 });
    }
}

/**
 * The Angular smoke app: a standalone component bootstrapped zoneless, everything from the Angular
 * package (the core included), every directive of the main entry and of every feature entry.
 */
export function angularSmokeMain(): string {
    const imports = FEATURES.map(
        ({ subpath, factory }) =>
            `import { ${factory} } from "@fragiola/gantt-angular/${subpath}";`,
    );
    return `${imports.join("\n")}
import { Component, provideZonelessChangeDetection, signal } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { createGanttModel, GANTT, type GanttTypes, injectGanttRef, injectGanttValue } from "@fragiola/gantt-angular";
import { GanttBaselineDirective } from "@fragiola/gantt-angular/baselines";
import {
    GanttDragPreviewDirective,
    GanttProgressHandleDirective,
    GanttResizeHandleDirective,
} from "@fragiola/gantt-angular/drag";
import { GanttLinkHandleDirective, GanttLinkPreviewDirective } from "@fragiola/gantt-angular/linking";
import { GanttDropIndicatorDirective } from "@fragiola/gantt-angular/reorder";
import { GanttSelectionRootDirective } from "@fragiola/gantt-angular/selection";

interface Types extends GanttTypes {
    readonly kinds: { phase: { owner: string } };
}

const features = [${FEATURES.map(({ factory }) => `${factory}()`).join(", ")}] as const;

@Component({
    selector: "app-level",
    template: "<output>{{ level() }}</output>",
})
class Level {
    readonly level = injectGanttValue<number, Types, typeof features>(
        (model) => model.get("zoom-level").level,
    );
}

@Component({
    selector: "app-root",
    imports: [
        GANTT,
        Level,
        GanttBaselineDirective,
        GanttDragPreviewDirective,
        GanttProgressHandleDirective,
        GanttResizeHandleDirective,
        GanttLinkHandleDirective,
        GanttLinkPreviewDirective,
        GanttDropIndicatorDirective,
        GanttSelectionRootDirective,
    ],
    template: \`
        <div [ganttRoot]="model" [ganttRef]="gantt" [(selected)]="selected" columns="1" aria-label="Smoke" style="height: 300px" (taskClick)="clicked($event.taskId)">
            <div ganttScale>
                <ng-template ganttScaleItem let-index="index">
                    <div [ganttScaleRow]="index">
                        <ng-template ganttScaleRowItem let-cell><div [ganttScaleCell]="cell">{{ cell.unit }}</div></ng-template>
                    </div>
                </ng-template>
            </div>
            <div ganttRows>
                <ng-template ganttRowsItem let-task>
                    <div ganttRow>
                        <div ganttCell><span ganttToggle></span>{{ task.id }}</div>
                        <div ganttTimelineCell>
                            <div *ganttBaseline></div>
                            <div *ganttBar="let bar" [style.opacity]="bar.progress">
                                <div ganttProgress></div>
                                <div [ganttResizeHandle]="'end'"></div>
                                <div ganttProgressHandle></div>
                                <div [ganttLinkHandle]="'finish'"></div>
                            </div>
                        </div>
                    </div>
                </ng-template>
            </div>
            <svg ganttLinks>
                <ng-template ganttLinksItem let-linkId><svg:path *ganttLink="linkId" /></ng-template>
            </svg>
            <div *ganttDragPreview="let preview">{{ preview.preview.start }}</div>
            <svg:path *ganttLinkPreview />
            <div *ganttDropIndicator></div>
            <app-level />
        </div>
    \`,
})
class App {
    readonly model = createGanttModel<Types, typeof features>(
        {
            version: 1,
            tasks: [
                { id: "a", type: "task", start: "2026-12-01", end: "2026-12-03", kind: "phase", data: { owner: "ana" } },
                { id: "b", type: "task", start: "2026-12-03", end: "2026-12-04", kind: "phase" },
            ],
            links: [{ id: "l", fromTaskId: "a", toTaskId: "b", type: "finish-to-start" }],
        },
        { features },
    );
    readonly gantt = injectGanttRef<Types, typeof features>();
    readonly selected = signal<readonly string[]>([]);
    clicked(taskId: string): void {
        this.gantt.current?.model.run("selection.set", { taskIds: [taskId] });
    }
}

bootstrapApplication(App, {
    providers: [provideZonelessChangeDetection()],
}).catch((error: unknown) => console.error(error));
`;
}

/** The Angular smoke app's pins: the Angular package's own. */
function angularPins(): Record<string, string> {
    return (
        JSON.parse(
            readFileSync(join(root, "packages/angular/package.json"), "utf8"),
        ) as { devDependencies: Record<string, string> }
    ).devDependencies;
}

/**
 * Installs the Angular tarball in a scratch zoneless Vite + Angular app, checks it with ngc
 * (strict templates, TypeScript 6: the Angular compiler's) and builds it.
 */
function angularSmoke(core: string, angular: string): void {
    const app = mkdtempSync(join(tmpdir(), "gantt-smoke-angular-"));
    const pin = angularPins();
    const version = (name: string) => pin[name] as string;
    try {
        const manifest = {
            name: "gantt-smoke-angular",
            private: true,
            type: "module",
            dependencies: {
                "@angular/common": version("@angular/common"),
                "@angular/compiler": version("@angular/compiler"),
                "@angular/core": version("@angular/core"),
                "@angular/platform-browser": version(
                    "@angular/platform-browser",
                ),
                "@fragiola/gantt-angular": `file:${angular}`,
                rxjs: version("rxjs"),
            },
            devDependencies: {
                "@analogjs/vite-plugin-angular": version(
                    "@analogjs/vite-plugin-angular",
                ),
                "@angular/build": version("@angular/build"),
                "@angular/compiler-cli": version("@angular/compiler-cli"),
                typescript: version("typescript"),
                vite: version("vite"),
            },
        };
        writeFileSync(join(app, "package.json"), JSON.stringify(manifest));
        // the core tarball for the version the Angular tarball pins; the Analog plugin's TypeScript
        // is the app's (6.0), and @angular/build's native helpers keep their prebuilt binaries
        writeFileSync(
            join(app, "pnpm-workspace.yaml"),
            [
                "overrides:",
                `  "@fragiola/gantt": "file:${core}"`,
                "packageExtensions:",
                '  "@analogjs/vite-plugin-angular":',
                "    peerDependencies:",
                '      typescript: "*"',
                "allowBuilds:",
                "  esbuild: true",
                '  "@parcel/watcher": false',
                "  lmdb: false",
                "  msgpackr-extract: false",
                "",
            ].join("\n"),
        );
        writeFileSync(
            join(app, "vite.config.js"),
            'import angular from "@analogjs/vite-plugin-angular";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({ plugins: [angular({ tsconfig: "tsconfig.json" })] });\n',
        );
        writeFileSync(
            join(app, "index.html"),
            '<!doctype html>\n<html lang="en">\n<body>\n<app-root></app-root>\n<script type="module" src="/src/main.ts"></script>\n</body>\n</html>\n',
        );
        // strict, strict templates, with the published declarations checked too (no skipLibCheck)
        writeFileSync(
            join(app, "tsconfig.json"),
            JSON.stringify({
                compilerOptions: {
                    target: "ES2022",
                    lib: ["ES2022", "DOM", "DOM.Iterable"],
                    module: "ESNext",
                    moduleResolution: "bundler",
                    strict: true,
                    noUncheckedIndexedAccess: true,
                    verbatimModuleSyntax: true,
                    useDefineForClassFields: false,
                    types: [],
                },
                angularCompilerOptions: {
                    strictTemplates: true,
                    strictInjectionParameters: true,
                    strictInputAccessModifiers: true,
                },
                include: ["src"],
            }),
        );
        mkdirSync(join(app, "src"));
        writeFileSync(join(app, "src/main.ts"), angularSmokeMain());
        run("pnpm", ["install", "--no-frozen-lockfile"], app);
        run("pnpm", ["exec", "ngc", "-p", "tsconfig.json", "--noEmit"], app);
        run("pnpm", ["exec", "vite", "build", "--logLevel", "warn"], app);
        console.log(
            "check-package: angular: the smoke app typechecks and builds",
        );
    } finally {
        rmSync(app, { recursive: true, force: true, maxRetries: 5 });
    }
}

function main() {
    const packs = mkdtempSync(join(tmpdir(), "gantt-pack-"));
    try {
        const names = readdirSync(join(root, "packages"));
        const unlisted = unlistedPackages(names);
        if (unlisted.length > 0) {
            throw new Error(
                `packages/${unlisted.join(", packages/")}: not the core, and no smoke app yet (scripts/check-package.ts)`,
            );
        }
        const core = pack("core", packs);
        const react = pack("react", packs);
        const vue = pack("vue", packs);
        const angular = pack("angular", packs);
        const problems = [
            ...lint("core", core),
            ...lint("react", react),
            ...lint("vue", vue),
            ...lint("angular", angular),
        ];
        if (problems.length > 0) {
            throw new Error(
                `The packed exports are wrong:\n${problems.join("\n")}`,
            );
        }
        coreSmoke(core);
        reactSmoke(core, react);
        vueSmoke(core, vue);
        angularSmoke(core, angular);
        console.log("check-package: every package can be published");
    } finally {
        rmSync(packs, { recursive: true, force: true, maxRetries: 5 });
    }
}

// only when run, not when a test imports it (`import.meta.main` holds through a symlinked path)
if (import.meta.main) {
    main();
}
