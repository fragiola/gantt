// The docs are written by hand, and this test keeps them honest. Shaped like Calendar's
// (fragiola/calendar, site/tests/docs-reference.test.ts, itself from Tree's and Dockable's), same
// author and licence.
//
// Why by hand: Fumadocs generates prop tables with fumadocs-typescript, which drives the
// TypeScript compiler API. This repo pins TypeScript 7, the native compiler, which ships no
// JavaScript compiler API. The tables live in site/docs/api/*.mdx instead, and the checks below
// fail when the sources and the pages drift apart:
//
// - the pages: every `.mdx` but the landing in the sidebar exactly once, every path a page, the
//   frontmatter's lengths (contract v1.9 §3.2), no `#` heading, no skipped level, only the
//   contract's components, every internal link to a page (and anchor) that exists;
// - the frameworks: every React snippet followed by its Vue one and its Angular one in
//   `<Framework>` blocks, no shared code block naming one framework's package, and each framework's checks below read the page as
//   its reader sees it (the shared text and its own blocks);
// - the React reference: every export of @fragiola/gantt-react on its page, every `Gantt.<Part>`
//   and feature part on its own page whose `## Props` table lists exactly its props interface's
//   fields and which names its `data-gantt-part`, every field of every other exported interface
//   a table row, every hook its section, the common props on the root page;
// - the Vue reference: the same of @fragiola/gantt-vue, every part's Vue props, slots and events
//   in its `## Props` (its Vue blocks), every composable its section;
// - the Angular reference: every export of @fragiola/gantt-angular on its page, every directive
//   on its part's page with its selector and its inputs and outputs in its `## Props` (its Angular
//   blocks), every injection function on the hooks page, every feature directive with its entry;
// - code blocks import only names their entry exports, and use only real `Gantt.<Part>`s;
// - the core reference: every command of the registry on the generated commands page (with every
//   payload and result field), every error code, every export of the core and of its feature
//   entries, every field of the JSON types, every member and key of the model and the engine,
//   every feature with its options and its names;
// - the concept pages: every part and state attribute, the children functions' identity contract,
//   and every example linked from a page.
//
// Interfaces are read with regular expressions (fields are the 4-space-indented `name?:` lines of
// an `export interface … {` block), which is enough for this codebase's formatting (Biome).

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "../..");
const DOCS_DIR = join(ROOT, "site/docs");
const REACT_SRC = join(ROOT, "packages/react/src");
const CORE_SRC = join(ROOT, "packages/core/src");
const API = join(DOCS_DIR, "api");

const read = (path: string) => readFileSync(path, "utf-8");

/** The frameworks the docs are written for, each in its `<Framework name="…">` blocks. */
type DocsFramework = "react" | "vue" | "angular";

/**
 * A page as one framework's reader sees it: the shared text and that framework's
 * `<Framework>` blocks, without the other framework's.
 */
const viewOf = (mdx: string, framework: DocsFramework) =>
    mdx.replace(
        /^<Framework name="(\w+)">\n[\s\S]*?^<\/Framework>\n?/gm,
        (block, name: string) => (name === framework ? block : ""),
    );

/** An API page as the React reader sees it (the React reference's checks read this). */
const page = (slug: string) => viewOf(read(join(API, `${slug}.mdx`)), "react");
/** An API page as the Vue reader sees it. */
const vuePage = (slug: string) => viewOf(read(join(API, `${slug}.mdx`)), "vue");
/** An API page as the Angular reader sees it. */
const ngPage = (slug: string) =>
    viewOf(read(join(API, `${slug}.mdx`)), "angular");
const docsPage = (path: string) => read(join(DOCS_DIR, `${path}.mdx`));

/** Every page, by its path (`guides/drag`), the landing as `index`. */
function readPages(dir: string): Map<string, string> {
    const pages = new Map<string, string>();
    for (const file of readdirSync(dir, {
        recursive: true,
        encoding: "utf-8",
    })) {
        if (file.endsWith(".mdx")) {
            pages.set(file.replace(/\.mdx$/, ""), read(join(dir, file)));
        }
    }
    return pages;
}

const PAGES = readPages(DOCS_DIR);

/** The example ids of the gallery (fixed in examples/shared/src/meta). */
const EXAMPLE_IDS = [
    "getting-started",
    "project-plan",
    "link-types",
    "summaries-and-milestones",
    "rtl",
    "readonly",
    "drag-resize-progress",
    "linking",
    "zoom",
    "reorder-and-indent",
    "selection",
    "working-time",
    "auto-scheduling",
    "baselines",
    "large-project",
    "task-editor",
    "toolbar",
    "context-menu",
    "tooltips",
    "link-delete",
    "display-modes",
    "undo",
    "inclusive-end",
];

/** The core's feature entries (`@fragiola/gantt/<entry>`) and their factories. */
const FEATURE_ENTRIES = [
    ["selection", "selection"],
    ["drag", "drag"],
    ["linking", "linking"],
    ["zoom", "zoom"],
    ["working-time", "workingTime"],
    ["scheduling", "scheduling"],
    ["critical-path", "criticalPath"],
    ["baselines", "baselines"],
    ["reorder", "reorder"],
] as const;

/** What the test reads of a command in the core's registry. */
interface CommandInfo {
    name: string;
    payloadSchema: { properties?: Record<string, unknown> };
    resultSchema: { properties?: Record<string, unknown> };
}

// the core, loaded at run time from its source: a computed path keeps the site's typecheck from
// checking the core too (it has its own)
const core = (await import(join(CORE_SRC, "index.ts"))) as {
    createGanttModel(
        json: unknown,
        options: { features: readonly unknown[] },
    ): { get(key: "commands"): readonly CommandInfo[] };
    FEATURE_KEYS: Record<string, unknown>;
};
const allFeatures = await Promise.all(
    FEATURE_ENTRIES.map(async ([entry, factory]) => {
        const module = (await import(
            join(CORE_SRC, entry, "index.ts")
        )) as Record<string, () => unknown>;
        return (module[factory] as () => unknown)();
    }),
);

interface Export {
    name: string;
    module: string;
}

/** `export { a, type B } from "./x"` and `export type { … } from "./x"` statements. */
function namedExports(source: string): Export[] {
    const exports: Export[] = [];
    for (const match of source.matchAll(
        /export (?:type )?\{([^}]*)\} from "([^"]+)"/g,
    )) {
        const [, names = "", module = ""] = match;
        for (const raw of names.split(",")) {
            const name = raw
                .trim()
                .replace(/^type\s+/, "")
                .split(/\s+as\s+/)
                .pop();
            if (name) exports.push({ name, module });
        }
    }
    return exports;
}

/** The names a module declares itself (`export function x`, `export const X`, `export interface Y`). */
function declaredExports(source: string): string[] {
    return [
        ...source.matchAll(
            /^export (?:declare )?(?:function|const|class|interface|type) (\w+)/gm,
        ),
    ].map((match) => match[1] ?? "");
}

/** Every name a module exports, named or declared. */
const exportedBy = (source: string) => [
    ...namedExports(source).map((entry) => entry.name),
    ...declaredExports(source),
    ...[...source.matchAll(/^export \* as (\w+) from/gm)].map(
        (m) => m[1] ?? "",
    ),
];

/**
 * The fields of `export interface <name> … { … }` (or of `export type <name> … = { … }`) in
 * `source`, or undefined when absent. `extendsNames` are the names in its heritage clause.
 */
function interfaceFields(
    source: string,
    name: string,
): { fields: string[]; extendsNames: string[] } | undefined {
    // an empty body (`extends DivPrimitiveProps<State> {}`) is a body too
    const declared = new RegExp(
        `export interface ${name}\\b([^{]*)\\{(?:\\}|([\\s\\S]*?)\\n\\})`,
    ).exec(source);
    const aliased = new RegExp(
        `export type ${name}\\b(?:<[^>]*>)?\\s*= \\{([\\s\\S]*?)\\n\\}`,
    ).exec(source);
    if (!declared && !aliased) return undefined;
    const heritage = declared?.[1] ?? "";
    const body = (declared ? declared[2] : aliased?.[1]) ?? "";
    const fields = [...body.matchAll(/^ {4}(?:readonly )?(\w+)\??:/gm)].map(
        (field) => field[1] ?? "",
    );
    // the bases after `extends`: not the type parameters (`<T extends …>`), not type arguments
    const bases = heritage
        .replace(/^\s*<[\s\S]*?>\s*(?=extends|$)/, "")
        .replace(/<[^>]*>/g, "")
        .replace(/^\s*extends\b/, "");
    const extendsNames = [...bases.matchAll(/\b([A-Z]\w*)\b/g)].map(
        (base) => base[1] ?? "",
    );
    return { fields, extendsNames };
}

/** The keys of the registry `export interface <name> { … }`: `"task-by"`, `rows`, … */
function registryKeys(source: string, name: string): string[] {
    const body =
        new RegExp(
            `export interface ${name}\\b[^{]*\\{([\\s\\S]*?)\\n\\}`,
        ).exec(source)?.[1] ?? "";
    return [...body.matchAll(/^ {4}"?([\w-]+)"?:/gm)].map(
        (match) => match[1] ?? "",
    );
}

/** The members of `export interface <name>`: its 4-space-indented fields and methods. */
function members(source: string, name: string): string[] {
    const start = source.indexOf(`export interface ${name}`);
    expect(start, name).toBeGreaterThanOrEqual(0);
    const body = source.slice(start, source.indexOf("\n}\n", start));
    return [
        ...new Set(
            [...body.matchAll(/^ {4}(?:readonly )?(\w+)[<(:?]/gm)].map(
                (match) => match[1] ?? "",
            ),
        ),
    ];
}

/** The first-cell names of every markdown table row: `` | `name(…)` | `` gives `name`. */
function tableRowNames(mdx: string): Set<string> {
    const names = new Set<string>();
    for (const match of mdx.matchAll(/^\| `([^`]+)`/gm)) {
        const cell = match[1] ?? "";
        names.add(cell.split(/[(<\s]/)[0] ?? cell);
    }
    return names;
}

/** The part of a page under `## <heading>`, up to the next `##`. */
function section(mdx: string, heading: string): string | undefined {
    const start = mdx.search(new RegExp(`^## ${heading}$`, "m"));
    if (start < 0) return undefined;
    const rest = mdx.slice(start).replace(/^.*\n/, "");
    const end = rest.search(/^## /m);
    return end < 0 ? rest : rest.slice(0, end);
}

/** `name` appears in the page as code: `` `name` ``, `` `name<…>` ``, `` `name(…)` ``. */
function mentions(mdx: string, name: string): boolean {
    return new RegExp(`\`${name}[\`<(.]`).test(mdx);
}

/** `key` appears in the page as a quoted key in code: `` `"task-by"` ``. */
function mentionsKey(mdx: string, key: string): boolean {
    return mdx.includes(`\`"${key}"\``);
}

/** A page without its fenced code blocks. */
const prose = (mdx: string) => mdx.replace(/^```[\s\S]*?^```/gm, "");

/** A page's prose without its inline code either. */
const plainText = (mdx: string) => prose(mdx).replace(/`[^`\n]*`/g, "");

/** The fenced code blocks of a page. */
const codeBlocks = (mdx: string) =>
    [...mdx.matchAll(/^```[^\n]*\n([\s\S]*?)^```/gm)].map(
        (match) => match[1] ?? "",
    );

/** A heading's anchor, as the site slugs it. */
const slug = (heading: string) =>
    heading
        .toLowerCase()
        .replace(/`/g, "")
        .replace(/[^\p{L}\p{N}\s-]/gu, "")
        .trim()
        .replace(/\s+/g, "-");

function frontmatter(mdx: string): Record<string, string> {
    const block = /^---\n([\s\S]*?)\n---\n/.exec(mdx)?.[1] ?? "";
    return Object.fromEntries(
        [...block.matchAll(/^(\w+): (.*)$/gm)].map((match) => [
            match[1] ?? "",
            match[2] ?? "",
        ]),
    );
}

interface SidebarEntry {
    readonly label: string;
    readonly path?: string;
    readonly href?: string;
}

const config = JSON.parse(read(join(DOCS_DIR, "config.json"))) as {
    sections: { label: string; pages: SidebarEntry[] }[];
};
const sidebarPaths = config.sections.flatMap((one) =>
    one.pages.flatMap((entry) => (entry.path ? [entry.path] : [])),
);

describe("the pages", () => {
    it("are each in the sidebar exactly once, and every sidebar path is a page", () => {
        const paths = [...PAGES.keys()].filter((path) => path !== "index");
        expect(paths.length).toBeGreaterThan(60);
        expect([...sidebarPaths].sort()).toEqual([...paths].sort());
        expect(new Set(sidebarPaths).size).toBe(sidebarPaths.length);
    });

    it("link the issues from the sidebar's More section", () => {
        const more = config.sections.find((one) => one.label === "More");
        expect(more?.pages).toContainEqual(
            expect.objectContaining({
                label: "Found a problem?",
                href: "https://github.com/fragiola/gantt/issues",
            }),
        );
    });

    it("have a title of at most 60 characters and a description of 50 to 160", () => {
        for (const [path, mdx] of PAGES) {
            const { title = "", description = "" } = frontmatter(mdx);
            expect(title.length, `${path}: title`).toBeGreaterThan(0);
            expect(title.length, `${path}: title`).toBeLessThanOrEqual(60);
            const plain = description.replace(/`/g, "");
            expect(plain.length, `${path}: description`).toBeGreaterThanOrEqual(
                50,
            );
            expect(plain.length, `${path}: description`).toBeLessThanOrEqual(
                160,
            );
        }
        expect(frontmatter(PAGES.get("index") ?? "").layout).toBe("landing");
    });

    it("have no # heading and skip no heading level", () => {
        for (const [path, mdx] of PAGES) {
            const headings = [...prose(mdx).matchAll(/^(#+) /gm)].map(
                (match) => match[1]?.length ?? 0,
            );
            let last = 1;
            for (const level of headings) {
                expect(level, `${path}: a # heading`).toBeGreaterThan(1);
                expect(level, `${path}: a skipped level`).toBeLessThanOrEqual(
                    last + 1,
                );
                last = level;
            }
        }
    });

    it("use only the contract's components", () => {
        const allowed = new Set([
            "Example",
            "Callout",
            "Tabs",
            "Tab",
            "Steps",
            "Step",
            "Cards",
            "Card",
            "InstallCommand",
            "Framework",
            "Hero",
            "Section",
            "Features",
            "Feature",
            "Pills",
        ]);
        const landingOnly = ["Hero", "Section", "Features", "Feature", "Pills"];
        for (const [path, mdx] of PAGES) {
            for (const [, name = ""] of plainText(mdx).matchAll(
                /<([A-Z]\w*)/g,
            )) {
                expect(allowed.has(name), `${path}: <${name}>`).toBe(true);
                if (path !== "index") {
                    expect(landingOnly, `${path}: <${name}>`).not.toContain(
                        name,
                    );
                }
            }
        }
        expect([
            ...prose(PAGES.get("index") ?? "").matchAll(/<Hero\b/g),
        ]).toHaveLength(1);
    });

    it("orders the landing's actions examples, the agent, then the docs", () => {
        const hrefs = [
            ...(PAGES.get("index") ?? "").matchAll(/href: "([^"]+)"/g),
        ].map((match) => match[1]);
        expect(hrefs.slice(0, 3)).toEqual([
            "/examples",
            "/ai",
            "/docs/getting-started/introduction",
        ]);
    });

    it("link only to pages, anchors and examples that exist, base-free", () => {
        const anchors = new Map(
            [...PAGES].map(([path, mdx]) => [
                path,
                new Set(
                    [...prose(mdx).matchAll(/^#{2,4} (.+)$/gm)].map((match) =>
                        slug(match[1] ?? ""),
                    ),
                ),
            ]),
        );
        const problems: string[] = [];
        for (const [path, mdx] of PAGES) {
            const text = prose(mdx);
            const links = [
                ...[...text.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]),
                ...[...text.matchAll(/href[=:] ?"([^"]+)"/g)].map((m) => m[1]),
            ].filter((link): link is string => link !== undefined);
            for (const link of links) {
                if (/^https?:/.test(link)) continue;
                if (link.startsWith("#")) {
                    if (!anchors.get(path)?.has(link.slice(1))) {
                        problems.push(`${path}: ${link} (no such anchor)`);
                    }
                    continue;
                }
                if (/^\.\.?\//.test(link) || link.endsWith(".mdx")) {
                    problems.push(`${path}: a relative link ${link}`);
                } else if (link.startsWith("/docs/")) {
                    const [target = "", anchor] = link
                        .slice("/docs/".length)
                        .split("#");
                    if (!PAGES.has(target)) problems.push(`${path}: ${link}`);
                    else if (anchor && !anchors.get(target)?.has(anchor)) {
                        problems.push(`${path}: ${link} (no such anchor)`);
                    }
                } else if (link.startsWith("/examples/")) {
                    const id = link.slice("/examples/".length).split(/[?#]/)[0];
                    if (!EXAMPLE_IDS.includes(id ?? "")) {
                        problems.push(`${path}: ${link}`);
                    }
                } else if (!["/", "/examples", "/ai"].includes(link)) {
                    problems.push(`${path}: ${link}`);
                }
            }
            for (const [, id = ""] of text.matchAll(
                /<Example\s+id="([^"]+)"/g,
            )) {
                if (!EXAMPLE_IDS.includes(id))
                    problems.push(`${path}: <Example id="${id}">`);
            }
        }
        expect(problems).toEqual([]);
    });

    it("link every example from a page", () => {
        const all = [...PAGES.values()].join("\n");
        const meta = join(ROOT, "examples/shared/src/meta");
        const ids = existsSync(meta)
            ? readdirSync(meta).map((file) => file.replace(/\.ts$/, ""))
            : [];
        for (const id of new Set([...EXAMPLE_IDS, ...ids])) {
            expect(
                all.includes(`<Example id="${id}"`) ||
                    all.includes(`id="${id}"`) ||
                    all.includes(`(/examples/${id})`),
                `example ${id} is linked from no page`,
            ).toBe(true);
        }
    });
});

const index = read(join(REACT_SRC, "index.ts"));
const parts = read(join(REACT_SRC, "parts.ts"));
const indexExports = namedExports(index);
const partExports = namedExports(parts);

/** Each primitive's `data-gantt-part`, and its page (the kebab-case of its name). */
const PART_NAMES: Record<string, string> = {
    Root: "root",
    Scale: "scale",
    ScaleRow: "scale-row",
    ScaleCell: "scale-cell",
    Rows: "rows",
    Row: "row",
    Cell: "cell",
    Toggle: "toggle",
    TimelineCell: "timeline-cell",
    Bar: "bar",
    Progress: "progress",
    Links: "links",
    Link: "link",
};

/** The feature parts: their entry, their module and their `data-gantt-part` (and page). */
const FEATURE_PARTS = [
    ["ResizeHandle", "drag", "drag/handles.tsx", "resize-handle"],
    ["ProgressHandle", "drag", "drag/handles.tsx", "progress-handle"],
    ["DragPreview", "drag", "drag/drag-preview.tsx", "drag-preview"],
    ["LinkHandle", "linking", "linking/link-handle.tsx", "link-handle"],
    ["LinkPreview", "linking", "linking/link-preview.tsx", "link-preview"],
    [
        "DropIndicator",
        "reorder",
        "reorder/drop-indicator.tsx",
        "drop-indicator",
    ],
    ["Baseline", "baselines", "baselines/baseline.tsx", "baseline"],
] as const;

/**
 * The page of an export of the main entry: the hooks page for a hook, a ref or the root hook's
 * result; the root page for the common props; else the page of the primitive its name starts
 * with (the longest: `ScaleCellProps` is `Gantt.ScaleCell`'s), `TaskPartState` the row's.
 */
function pageOf(name: string): string {
    if (
        /^(use|create)[A-Z]/.test(name) ||
        /^(UseGantt|GanttHandle|GanttRef)/.test(name)
    ) {
        return "hooks";
    }
    if (name === "Gantt") return "root";
    if (/PrimitiveProps$|^Render/.test(name)) return "root";
    if (name === "TaskPartState") return "row";
    const part = Object.keys(PART_NAMES)
        .filter((one) => name.startsWith(one))
        .sort((a, b) => b.length - a.length)[0];
    return part ? (PART_NAMES[part] as string) : "";
}

function sourceOf(module: string, base = REACT_SRC): string {
    const file = join(base, module.replace(/^\.\//, ""));
    return existsSync(`${file}.tsx`) ? read(`${file}.tsx`) : read(`${file}.ts`);
}

/** The props of a part whose props type is an alias with no braces of its own. */
const ALIASED_PROPS: Record<string, string[]> = {
    TimelineCellProps: ["children"],
    LinkPreviewProps: [],
};

/** The `## Props` rows of a page are exactly the fields of `propsName` in `source`. */
function expectPropsTable(
    slug: string,
    source: string,
    propsName: string,
): number {
    const props = interfaceFields(source, propsName);
    const fields = props?.fields ?? ALIASED_PROPS[propsName];
    expect(fields, propsName).toBeDefined();
    const table = section(page(slug), "Props");
    expect(table, `## Props on api/${slug}.mdx`).toBeDefined();
    expect(
        [...tableRowNames(table ?? "")].sort(),
        `the ## Props rows of api/${slug}.mdx are ${propsName}'s own props`,
    ).toEqual([...(fields ?? [])].sort());
    if (slug !== "root") {
        expect(table, `api/${slug}.mdx links the common props`).toContain(
            "/docs/api/root#common-props",
        );
    }
    return fields?.length ?? 0;
}

/** An API page opens with a behaviour summary and shows a typed snippet. */
function expectApiPage(slug: string) {
    const mdx = page(slug);
    expect(mdx, `api/${slug}.mdx has a ## Behaviour`).toMatch(
        /^## Behaviour$/m,
    );
    expect(mdx, `api/${slug}.mdx has a tsx snippet`).toMatch(/^```tsx/m);
}

describe("the React reference", () => {
    it("re-exports the core and exports the Gantt namespace from parts.ts", () => {
        expect(index).toMatch(/^export \* from "@fragiola\/gantt";$/m);
        expect(index).toMatch(/export \* as Gantt from "\.\/parts"/);
    });

    it("documents every part as Gantt.<Part> on its own page, with its data-gantt-part", () => {
        expect(partExports.map((entry) => entry.name).sort()).toEqual(
            Object.keys(PART_NAMES).sort(),
        );
        for (const { name } of partExports) {
            const slug = PART_NAMES[name] as string;
            const mdx = page(slug);
            expect(mdx, `api/${slug}.mdx`).toMatch(
                new RegExp(`^title: Gantt\\.${name}$`, "m"),
            );
            expectApiPage(slug);
            expect(mdx, `api/${slug}.mdx`).toContain(
                `\`data-gantt-part="${slug}"\``,
            );
        }
    });

    it("mentions every named export on its page", () => {
        expect(indexExports.length).toBeGreaterThan(40);
        for (const { name } of indexExports) {
            const slug = pageOf(name);
            expect(slug, `no page for ${name}`).not.toBe("");
            expect(
                mentions(page(slug), name),
                `${name} on api/${slug}.mdx`,
            ).toBe(true);
        }
    });

    it("lists exactly the props of <Part>Props in each part's ## Props table", () => {
        let checked = 0;
        for (const { name, module } of partExports) {
            const propsName =
                name === "Root" ? "RootBaseProps" : `${name}Props`;
            checked += expectPropsTable(
                PART_NAMES[name] as string,
                sourceOf(module),
                propsName,
            );
        }
        // the parser found the props (a formatting change must not silently pass)
        expect(checked).toBeGreaterThan(20);
    });

    it("has a table row for every field of every other exported interface", () => {
        let checked = 0;
        for (const { name, module } of indexExports) {
            if (name.endsWith("Props") && name !== "RootSelectionProps")
                continue;
            const found = interfaceFields(sourceOf(module), name);
            if (!found) continue;
            const slug = pageOf(name);
            const rows = tableRowNames(page(slug));
            for (const field of found.fields) {
                checked++;
                expect(
                    rows.has(field),
                    `${name}.${field} has no row on api/${slug}.mdx`,
                ).toBe(true);
            }
        }
        expect(checked).toBeGreaterThan(25);
    });

    it("documents the common props and the selection props on the root page", () => {
        const common = interfaceFields(
            read(join(REACT_SRC, "utils/render.ts")),
            "PrimitiveProps",
        )?.fields;
        expect(common).toEqual(["render", "className", "style", "ref"]);
        const rows = tableRowNames(section(page("root"), "Common props") ?? "");
        for (const field of common ?? []) {
            expect(rows.has(field), `PrimitiveProps.${field}`).toBe(true);
        }
        const selection = tableRowNames(
            section(page("root"), "Selection props") ?? "",
        );
        expect([...selection].sort()).toEqual(["onSelectedChange", "selected"]);
    });

    it("gives every hook its own section on the hooks page", () => {
        const mdx = page("hooks");
        const hooks = indexExports.filter((entry) =>
            /^(use|create)[A-Z]/.test(entry.name),
        );
        expect(hooks.length).toBeGreaterThan(8);
        for (const { name } of hooks) {
            expect(mdx, `## \`${name}\` on api/hooks.mdx`).toMatch(
                new RegExp(`^## \`${name}\``, "m"),
            );
        }
    });
});

describe("the React feature entries", () => {
    it("re-export the core's feature entry", () => {
        for (const [entry] of FEATURE_ENTRIES) {
            expect(read(join(REACT_SRC, entry, "index.ts"))).toMatch(
                new RegExp(
                    `^export \\* from "@fragiola/gantt/${entry}";$`,
                    "m",
                ),
            );
        }
    });

    it("give every feature part its own page, with its props, its state and its data-gantt-part", () => {
        const exported = FEATURE_ENTRIES.flatMap(([entry]) =>
            namedExports(read(join(REACT_SRC, entry, "index.ts"))),
        )
            .map((entry) => entry.name)
            .filter(
                (name) => /^[A-Z]/.test(name) && !/(Props|State)$/.test(name),
            );
        expect(exported.sort()).toEqual(
            FEATURE_PARTS.map((entry) => entry[0]).sort(),
        );
        for (const [name, entry, file, part] of FEATURE_PARTS) {
            const mdx = page(part);
            expect(mdx).toMatch(new RegExp(`^title: ${name}$`, "m"));
            expect(mdx, `api/${part}.mdx names its entry`).toContain(
                `@fragiola/gantt-react/${entry}`,
            );
            expect(mdx).toContain(`\`data-gantt-part="${part}"\``);
            expectApiPage(part);
            const source = read(join(REACT_SRC, file));
            expectPropsTable(part, source, `${name}Props`);
            const rows = tableRowNames(mdx);
            for (const field of interfaceFields(source, `${name}State`)
                ?.fields ?? []) {
                expect(rows.has(field), `${name}State.${field}`).toBe(true);
            }
        }
    });

    it("mention every export of the feature entries on an API page", () => {
        const pages = readdirSync(API)
            .filter((file) => file.endsWith(".mdx"))
            .map((file) => read(join(API, file)));
        const names = FEATURE_ENTRIES.flatMap(([entry]) => [
            ...namedExports(read(join(REACT_SRC, entry, "index.ts"))).map(
                (one) => one.name,
            ),
            ...declaredExports(read(join(CORE_SRC, entry, "index.ts"))),
        ]);
        const missing = names.filter(
            (name) => !pages.some((mdx) => mentions(mdx, name)),
        );
        expect(missing, "feature exports no API page mentions").toEqual([]);
    });
});

const VUE_SRC = join(ROOT, "packages/vue/src");
const vueIndex = read(join(VUE_SRC, "index.ts"));
const vueParts = namedExports(read(join(VUE_SRC, "parts.ts")));

/** A camelCase name in kebab-case, as a Vue template writes a prop or an event. */
const kebab = (name: string) =>
    name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** The Vue feature parts' modules, by their React module (`drag/handles.tsx` → `drag/handles.ts`). */
const vueModule = (file: string) => file.replace(/\.tsx$/, ".ts");

/**
 * The page of an export of the Vue main entry: the hooks page for a composable, a gantt ref and
 * what a part composable returns; the root page for the typed namespace and the common props and
 * slots; the rows page for its slot's scope; else the React rule.
 */
function vuePageOf(name: string): string {
    if (/^(Part|UseGantt|GanttHandle|GanttRef)/.test(name)) return "hooks";
    if (
        /^(typedGantt|TypedGantt|GanttRoot|GanttComponent|SlotFunction|AsProp|ElementRef)$/.test(
            name,
        )
    ) {
        return "root";
    }
    if (name === "RowScope") return "rows";
    return pageOf(name);
}

/**
 * The `## Props` rows of a part's page for the Vue reader are exactly its Vue props (in
 * kebab-case), its slots (`#name`) and the `extra` rows (the root's events).
 */
function expectVueProps(
    slug: string,
    source: string,
    names: { props: string; slots: string },
    extra: string[] = [],
): number {
    const props = interfaceFields(source, names.props)?.fields ?? [];
    const slots = interfaceFields(source, names.slots)?.fields ?? [];
    const table = section(vuePage(slug), "Props");
    expect(table, `## Props on api/${slug}.mdx`).toBeDefined();
    const expected = [
        ...props.map(kebab),
        ...slots.map((slot) => `#${slot}`),
        ...extra,
    ];
    expect(
        [...tableRowNames(table ?? "")].sort(),
        `the ## Props rows of api/${slug}.mdx for Vue are ${names.props}'s props and ${names.slots}' slots`,
    ).toEqual(expected.sort());
    expect(vuePage(slug), `api/${slug}.mdx has a vue snippet`).toMatch(
        /^```vue/m,
    );
    return expected.length;
}

describe("the Vue reference", () => {
    it("re-exports the core and exports the Gantt namespace from parts.ts, the same parts as React's", () => {
        expect(vueIndex).toMatch(/^export \* from "@fragiola\/gantt";$/m);
        expect(vueIndex).toMatch(/export \* as Gantt from "\.\/parts"/);
        expect(vueParts.map((entry) => entry.name).sort()).toEqual(
            partExports.map((entry) => entry.name).sort(),
        );
    });

    it("mentions every named export on its page", () => {
        const names = namedExports(vueIndex).map((entry) => entry.name);
        expect(names.length).toBeGreaterThan(50);
        const missing = names.filter((name) => {
            const slug = vuePageOf(name);
            return slug === "" || !mentions(vuePage(slug), name);
        });
        expect(missing, "Vue exports not on their page").toEqual([]);
    });

    it("lists each part's Vue props, slots and events in its ## Props", () => {
        let checked = 0;
        for (const { name, module } of vueParts) {
            const slug = PART_NAMES[name] as string;
            const source = sourceOf(module, VUE_SRC);
            const root = name === "Root";
            const events = root
                ? (
                      interfaceFields(source, "RootEngineEmits")?.fields ?? []
                  ).map((event) => `@${kebab(event)}`)
                : [];
            if (root) expect(events.length).toBe(3);
            checked += expectVueProps(
                slug,
                source,
                {
                    props: root ? "RootBaseProps" : `${name}Props`,
                    slots:
                        name === "TimelineCell" ? "CellSlots" : `${name}Slots`,
                },
                events,
            );
        }
        expect(checked).toBeGreaterThan(20);
    });

    it("has a row for every field of every Vue state", () => {
        for (const { name, module } of vueParts) {
            const slug = PART_NAMES[name] as string;
            const source = sourceOf(module, VUE_SRC);
            const rows = tableRowNames(vuePage(slug));
            for (const field of interfaceFields(source, `${name}State`)
                ?.fields ?? []) {
                expect(rows.has(field), `${name}State.${field}`).toBe(true);
            }
        }
    });

    it("documents the common props and slots and the selection's v-model on the root page", () => {
        const common = tableRowNames(
            section(vuePage("root"), "Common props") ?? "",
        );
        const props = interfaceFields(
            read(join(VUE_SRC, "utils/primitive.ts")),
            "PrimitiveProps",
        )?.fields;
        const slots = interfaceFields(
            read(join(VUE_SRC, "utils/render.ts")),
            "RenderSlot",
        )?.fields;
        expect(props).toEqual(["as"]);
        expect(slots).toEqual(["render"]);
        for (const row of ["as", "#render", "class", "style"]) {
            expect(common.has(row), `Vue common ${row}`).toBe(true);
        }
        const selection = tableRowNames(
            section(vuePage("root"), "Selection props") ?? "",
        );
        expect([...selection].sort()).toEqual(
            ["@selected-change", "@update:selected", "selected"].sort(),
        );
    });

    it("gives every composable its own section on the hooks page, with its Vue usage", () => {
        const mdx = read(join(API, "hooks.mdx"));
        const composables = namedExports(vueIndex).filter((entry) =>
            /^(use|create)[A-Z]/.test(entry.name),
        );
        expect(composables.length).toBeGreaterThan(8);
        for (const { name } of composables) {
            const text = section(mdx, `\`${name}\``) ?? "";
            expect(text, `## \`${name}\` on api/hooks.mdx`).not.toBe("");
            expect(text, `${name}'s Vue block`).toContain(
                '<Framework name="vue">',
            );
        }
    });
});

describe("the Vue feature entries", () => {
    it("re-export the core's feature entry", () => {
        for (const [entry] of FEATURE_ENTRIES) {
            expect(read(join(VUE_SRC, entry, "index.ts"))).toMatch(
                new RegExp(
                    `^export \\* from "@fragiola/gantt/${entry}";$`,
                    "m",
                ),
            );
        }
    });

    it("give every feature part its Vue entry, props, slots and state on its page", () => {
        const exported = FEATURE_ENTRIES.flatMap(([entry]) =>
            namedExports(read(join(VUE_SRC, entry, "index.ts"))),
        )
            .map((entry) => entry.name)
            .filter(
                (name) =>
                    /^[A-Z]/.test(name) && !/(Props|State|Slots)$/.test(name),
            );
        expect(exported.sort()).toEqual(
            FEATURE_PARTS.map((entry) => entry[0]).sort(),
        );
        for (const [name, entry, file, part] of FEATURE_PARTS) {
            expect(
                vuePage(part),
                `api/${part}.mdx names its Vue entry`,
            ).toContain(`@fragiola/gantt-vue/${entry}`);
            const source = read(join(VUE_SRC, vueModule(file)));
            expectVueProps(part, source, {
                props: `${name}Props`,
                slots: `${name}Slots`,
            });
            const rows = tableRowNames(vuePage(part));
            for (const field of interfaceFields(source, `${name}State`)
                ?.fields ?? []) {
                expect(rows.has(field), `${name}State.${field}`).toBe(true);
            }
        }
    });

    it("mention every export of the Vue feature entries on an API page", () => {
        const pages = readdirSync(API)
            .filter((file) => file.endsWith(".mdx"))
            .map((file) => vuePage(file.replace(/\.mdx$/, "")));
        const names = FEATURE_ENTRIES.flatMap(([entry]) =>
            namedExports(read(join(VUE_SRC, entry, "index.ts"))),
        ).map((entry) => entry.name);
        const missing = names.filter(
            (name) => !pages.some((mdx) => mentions(mdx, name)),
        );
        expect(missing, "Vue feature exports no API page mentions").toEqual([]);
    });
});

const NG = join(ROOT, "packages/angular");
const ngIndex = read(join(NG, "src/public-api.ts"));

/**
 * Each directive of the Angular package: its class, its file, its selector's attribute (the
 * input that takes the part's value, or the attribute itself) and its part's page.
 */
const NG_DIRECTIVES = [
    ["GanttRootDirective", "src/root/root.directive.ts", "ganttRoot", "root"],
    [
        "GanttScaleDirective",
        "src/scale/scale.directive.ts",
        "ganttScale",
        "scale",
    ],
    [
        "GanttScaleItemDirective",
        "src/scale/scale.directive.ts",
        "ganttScaleItem",
        "scale",
    ],
    [
        "GanttScaleRowDirective",
        "src/scale/scale.directive.ts",
        "ganttScaleRow",
        "scale-row",
    ],
    [
        "GanttScaleRowItemDirective",
        "src/scale/scale.directive.ts",
        "ganttScaleRowItem",
        "scale-row",
    ],
    [
        "GanttScaleCellDirective",
        "src/scale/scale.directive.ts",
        "ganttScaleCell",
        "scale-cell",
    ],
    ["GanttRowsDirective", "src/rows/rows.directive.ts", "ganttRows", "rows"],
    [
        "GanttRowsItemDirective",
        "src/rows/rows.directive.ts",
        "ganttRowsItem",
        "rows",
    ],
    ["GanttRowDirective", "src/rows/row.directive.ts", "ganttRow", "row"],
    ["GanttCellDirective", "src/rows/cell.directive.ts", "ganttCell", "cell"],
    [
        "GanttToggleDirective",
        "src/rows/toggle.directive.ts",
        "ganttToggle",
        "toggle",
    ],
    [
        "GanttTimelineCellDirective",
        "src/rows/cell.directive.ts",
        "ganttTimelineCell",
        "timeline-cell",
    ],
    ["GanttBarDirective", "src/bar/bar.directive.ts", "ganttBar", "bar"],
    [
        "GanttProgressDirective",
        "src/bar/progress.directive.ts",
        "ganttProgress",
        "progress",
    ],
    [
        "GanttLinksDirective",
        "src/links/links.directive.ts",
        "ganttLinks",
        "links",
    ],
    [
        "GanttLinksItemDirective",
        "src/links/links.directive.ts",
        "ganttLinksItem",
        "links",
    ],
    ["GanttLinkDirective", "src/links/links.directive.ts", "ganttLink", "link"],
    [
        "GanttResizeHandleDirective",
        "drag/directives/handles.directive.ts",
        "ganttResizeHandle",
        "resize-handle",
    ],
    [
        "GanttProgressHandleDirective",
        "drag/directives/handles.directive.ts",
        "ganttProgressHandle",
        "progress-handle",
    ],
    [
        "GanttDragPreviewDirective",
        "drag/directives/drag-preview.directive.ts",
        "ganttDragPreview",
        "drag-preview",
    ],
    [
        "GanttLinkHandleDirective",
        "linking/directives/link-handle.directive.ts",
        "ganttLinkHandle",
        "link-handle",
    ],
    [
        "GanttLinkPreviewDirective",
        "linking/directives/link-preview.directive.ts",
        "ganttLinkPreview",
        "link-preview",
    ],
    [
        "GanttDropIndicatorDirective",
        "reorder/directives/drop-indicator.directive.ts",
        "ganttDropIndicator",
        "drop-indicator",
    ],
    [
        "GanttBaselineDirective",
        "baselines/directives/baseline.directive.ts",
        "ganttBaseline",
        "baseline",
    ],
] as const;

/** The inputs and outputs a directive's class declares (`readonly x = input(…)`, `output<…>()`). */
function bindingsOf(source: string, directive: string): string[] {
    const start = source.indexOf(`export class ${directive}`);
    expect(start, directive).toBeGreaterThanOrEqual(0);
    const next = source.indexOf("\nexport ", start + 1);
    const body = source.slice(start, next < 0 ? undefined : next);
    return [...body.matchAll(/^ {4}readonly (\w+) = (?:input|output)\b/gm)].map(
        (match) => match[1] ?? "",
    );
}

/** The page of an export of the Angular main entry. */
function ngPageOf(name: string): string {
    if (/^(inject|create)[A-Z]/.test(name)) return "hooks";
    if (/^(InjectGantt|GanttHandle|GanttRef)/.test(name)) return "hooks";
    if (name === "GANTT") return "root";
    const directive = NG_DIRECTIVES.find(([cls]) => cls === name);
    if (directive) return directive[3];
    if (/^RowsItem/.test(name)) return "rows";
    if (/^ScaleItem/.test(name)) return "scale";
    if (/^ScaleRowItem/.test(name)) return "scale-row";
    if (/^LinksItem/.test(name)) return "links";
    return pageOf(name);
}

describe("the Angular reference", () => {
    it("re-exports the core, and has a directive for every part of the Gantt namespace", () => {
        expect(ngIndex).toMatch(/^export \* from "@fragiola\/gantt";$/m);
        const names = exportedBy(ngIndex);
        for (const part of Object.keys(PART_NAMES)) {
            expect(names, part).toContain(`Gantt${part}Directive`);
        }
    });

    it("mentions every named export on its page", () => {
        const names = namedExports(ngIndex).map((entry) => entry.name);
        expect(names.length).toBeGreaterThan(40);
        const missing = names.filter((name) => {
            const slug = ngPageOf(name);
            return slug === "" || !mentions(ngPage(slug), name);
        });
        expect(missing, "Angular exports not on their page").toEqual([]);
    });

    it("names every directive and its selector on its part's page, its inputs and outputs in its ## Props", () => {
        let checked = 0;
        for (const [name, file, attribute, slug] of NG_DIRECTIVES) {
            const mdx = ngPage(slug);
            expect(mentions(mdx, name), `${name} on api/${slug}.mdx`).toBe(
                true,
            );
            expect(mdx, `${attribute} on api/${slug}.mdx`).toContain(attribute);
            expect(mdx, `api/${slug}.mdx has an Angular snippet`).toMatch(
                /^```(ts|html)/m,
            );
            if (name === "GanttRootDirective") continue;
            // its ## Props (the link preview, with no props of its own: its Angular usage)
            const rows = new Set([
                ...tableRowNames(section(mdx, "Props") ?? ""),
                ...(slug === "link-preview" ? tableRowNames(mdx) : []),
            ]);
            for (const binding of [
                attribute,
                ...bindingsOf(read(join(NG, file)), name),
            ]) {
                checked++;
                expect(
                    rows.has(binding),
                    `${name}.${binding} in api/${slug}.mdx's ## Props`,
                ).toBe(true);
            }
        }
        expect(checked).toBeGreaterThan(25);
    });

    it("documents the root's inputs and outputs and its selection's [(selected)] on the root page", () => {
        const root = read(join(NG, "src/root/root.directive.ts"));
        const rows = tableRowNames(section(ngPage("root"), "Props") ?? "");
        const bindings = bindingsOf(root, "GanttRootDirective");
        expect(bindings.length).toBeGreaterThan(12);
        for (const binding of bindings) {
            expect(rows.has(binding), `GanttRootDirective.${binding}`).toBe(
                true,
            );
        }
        const selection = tableRowNames(
            section(ngPage("root"), "Selection props") ?? "",
        );
        expect([...selection].sort()).toEqual(
            bindingsOf(
                read(
                    join(
                        NG,
                        "selection/directives/selection-root.directive.ts",
                    ),
                ),
                "GanttSelectionRootDirective",
            ).sort(),
        );
    });

    it("gives every injection function its Angular block on the hooks page", () => {
        const mdx = read(join(API, "hooks.mdx"));
        const functions = namedExports(ngIndex).filter((entry) =>
            /^(inject|create)[A-Z]/.test(entry.name),
        );
        expect(functions.length).toBeGreaterThan(8);
        const angular = viewOf(mdx, "angular");
        for (const { name } of functions) {
            expect(mentions(angular, name), `${name} on api/hooks.mdx`).toBe(
                true,
            );
        }
        expect(
            mdx.match(/^<Framework name="angular">$/gm)?.length ?? 0,
        ).toBeGreaterThanOrEqual(9);
    });
});

describe("the Angular feature entries", () => {
    it("re-export the core's feature entry", () => {
        for (const [entry] of FEATURE_ENTRIES) {
            expect(read(join(NG, entry, "public-api.ts"))).toMatch(
                new RegExp(
                    `^export \\* from "@fragiola/gantt/${entry}";$`,
                    "m",
                ),
            );
        }
    });

    it("name every feature directive's entry on its page", () => {
        for (const [name, file, , slug] of NG_DIRECTIVES) {
            const entry = file.split("/")[0] ?? "";
            if (entry === "src") continue;
            expect(
                ngPage(slug),
                `api/${slug}.mdx names ${name}'s entry`,
            ).toContain(`@fragiola/gantt-angular/${entry}`);
        }
    });

    it("mention every export of the Angular feature entries on an API page", () => {
        const pages = readdirSync(API)
            .filter((file) => file.endsWith(".mdx"))
            .map((file) => ngPage(file.replace(/\.mdx$/, "")));
        const names = FEATURE_ENTRIES.flatMap(([entry]) =>
            namedExports(read(join(NG, entry, "public-api.ts"))),
        ).map((entry) => entry.name);
        const missing = names.filter(
            (name) => !pages.some((mdx) => mentions(mdx, name)),
        );
        expect(missing, "Angular feature exports no API page mentions").toEqual(
            [],
        );
    });
});

describe("the frameworks", () => {
    it("give every React block its Vue and its Angular variants, right after it", () => {
        const offenders: string[] = [];
        for (const [path, mdx] of PAGES) {
            const order = [...mdx.matchAll(/^<Framework name="(\w+)">$/gm)].map(
                (match) => match[1] ?? "",
            );
            for (let at = 0; at < order.length; at += 3) {
                if (order.slice(at, at + 3).join(",") !== "react,vue,angular") {
                    offenders.push(
                        `${path}: ${order.slice(at, at + 3).join(",")}`,
                    );
                    break;
                }
            }
        }
        expect(offenders).toEqual([]);
    });

    it("close every <Framework> block, nest none, and set each tag apart", () => {
        for (const [path, mdx] of PAGES) {
            const tags = [...mdx.matchAll(/^<(\/?)Framework\b/gm)].map(
                (match) => (match[1] ? "close" : "open"),
            );
            for (let at = 0; at < tags.length; at += 2) {
                expect(tags.slice(at, at + 2), path).toEqual(["open", "close"]);
            }
            // a block's tags stand on their own lines between blank lines, or MDX reads them inline
            expect(
                mdx.match(
                    /[^\n]\n<\/?Framework\b|<\/?Framework\b[^\n]*\n[^\n]/g,
                ),
                path,
            ).toBeNull();
        }
    });

    it("write tsx only for React, vue only for Vue, and neither for Angular", () => {
        const offenders: string[] = [];
        for (const [path, mdx] of PAGES) {
            for (const block of codeBlocks(viewOf(mdx, "vue"))) {
                if (
                    /from "react"|@fragiola\/gantt-react|className=/.test(block)
                )
                    offenders.push(`${path} (vue): ${block.split("\n")[0]}`);
            }
            if (/^```tsx/m.test(viewOf(mdx, "vue")))
                offenders.push(`${path}: a tsx block the Vue reader sees`);
            if (/^```vue/m.test(viewOf(mdx, "react")))
                offenders.push(`${path}: a vue block the React reader sees`);
            const angular = viewOf(mdx, "angular");
            if (/^```(tsx|vue)/m.test(angular))
                offenders.push(
                    `${path}: a tsx or vue block the Angular reader sees`,
                );
            for (const block of codeBlocks(angular)) {
                if (
                    /from "react"|from "vue"|@fragiola\/gantt-(react|vue)|className=|v-slot/.test(
                        block,
                    )
                )
                    offenders.push(
                        `${path} (angular): ${block.split("\n")[0]}`,
                    );
            }
        }
        expect(offenders).toEqual([]);
    });

    it("import framework-neutral snippets from the core, never from one framework's package", () => {
        // a code block outside <Framework> is read by every framework's reader
        const offenders: string[] = [];
        for (const [path, mdx] of PAGES) {
            const neutral = mdx.replace(
                /^<Framework[\s\S]*?^<\/Framework>/gm,
                "",
            );
            for (const code of codeBlocks(neutral)) {
                const named = [
                    "@fragiola/gantt-react",
                    "@fragiola/gantt-vue",
                    "@fragiola/gantt-angular",
                ].filter((adapter) => code.includes(adapter));
                if (named.length === 1) {
                    offenders.push(`${path}: ${code.split("\n")[0]}`);
                }
            }
        }
        expect(offenders).toEqual([]);
    });

    it("show the Vue and the Angular package's install on the installation page", () => {
        const mdx = docsPage("getting-started/installation");
        expect(viewOf(mdx, "vue")).toContain("@fragiola/gantt-vue");
        expect(viewOf(mdx, "vue")).not.toContain("@fragiola/gantt-react");
        expect(viewOf(mdx, "angular")).toContain(
            "npm install @fragiola/gantt-angular",
        );
        expect(viewOf(mdx, "angular")).not.toContain("@fragiola/gantt-react");
    });
});

describe("the code blocks", () => {
    /** What each entry a snippet may import from exports. */
    const coreMain = exportedBy(read(join(CORE_SRC, "index.ts")));
    const entries = new Map<string, Set<string>>([
        ["@fragiola/gantt", new Set(coreMain)],
        ["@fragiola/gantt-react", new Set([...coreMain, ...exportedBy(index)])],
        [
            "@fragiola/gantt-vue",
            new Set([...coreMain, ...exportedBy(vueIndex)]),
        ],
        [
            "@fragiola/gantt-angular",
            new Set([...coreMain, ...exportedBy(ngIndex)]),
        ],
        ...FEATURE_ENTRIES.flatMap(([entry]) => {
            const coreNames = exportedBy(
                read(join(CORE_SRC, entry, "index.ts")),
            );
            const reactNames = exportedBy(
                read(join(REACT_SRC, entry, "index.ts")),
            );
            const vueNames = exportedBy(read(join(VUE_SRC, entry, "index.ts")));
            const ngNames = exportedBy(read(join(NG, entry, "public-api.ts")));
            return [
                [`@fragiola/gantt/${entry}`, new Set(coreNames)],
                [
                    `@fragiola/gantt-react/${entry}`,
                    new Set([...coreNames, ...reactNames]),
                ],
                [
                    `@fragiola/gantt-vue/${entry}`,
                    new Set([...coreNames, ...vueNames]),
                ],
                [
                    `@fragiola/gantt-angular/${entry}`,
                    new Set([...coreNames, ...ngNames]),
                ],
            ] as [string, Set<string>][];
        }),
    ]);

    it("import only names their entry exports", () => {
        const problems: string[] = [];
        for (const [path, mdx] of PAGES) {
            for (const code of codeBlocks(mdx)) {
                for (const [, list = "", from = ""] of code.matchAll(
                    /import (?:type )?\{([^}]*)\} from "(@fragiola\/[^"]+)"/g,
                )) {
                    const names = entries.get(from);
                    if (!names) {
                        problems.push(`${path}: no entry ${from}`);
                        continue;
                    }
                    for (const raw of list.split(",")) {
                        const name = raw
                            .trim()
                            .replace(/^type\s+/, "")
                            .split(/\s+as\s+/)[0];
                        if (name && !names.has(name))
                            problems.push(`${path}: ${name} from ${from}`);
                    }
                }
            }
        }
        expect(problems).toEqual([]);
    });

    it("use only the primitives of the Gantt namespace", () => {
        const problems: string[] = [];
        for (const [path, mdx] of PAGES) {
            for (const [, name = ""] of mdx.matchAll(/\bGantt\.([A-Z]\w*)/g)) {
                if (!(name in PART_NAMES))
                    problems.push(`${path}: Gantt.${name}`);
            }
        }
        expect(problems).toEqual([]);
    });
});

describe("the concept pages", () => {
    it("list every part name on the state attributes page", () => {
        const mdx = docsPage("concepts/state-attributes");
        const names = [
            ...Object.values(PART_NAMES),
            ...FEATURE_PARTS.map((entry) => entry[3]),
        ];
        expect(names.length).toBeGreaterThan(18);
        for (const name of names)
            expect(mdx, `part "${name}"`).toContain(`\`${name}\``);
    });

    it("list every state attribute", () => {
        const sources = [CORE_SRC, REACT_SRC]
            .flatMap((dir) =>
                readdirSync(dir, { recursive: true, encoding: "utf-8" })
                    .filter((file) => /\.tsx?$/.test(file))
                    .map((file) => read(join(dir, file))),
            )
            .join("\n");
        const attributes = new Set([
            ...[...sources.matchAll(/"(data-[\w-]+)"/g)].map(
                (match) => match[1] ?? "",
            ),
            // `data-${task.type}`: a summary's and a milestone's
            "data-summary",
            "data-milestone",
        ]);
        expect(attributes.size).toBeGreaterThan(20);
        const rows = tableRowNames(docsPage("concepts/state-attributes"));
        for (const attribute of attributes) {
            expect(rows.has(attribute), `${attribute} row`).toBe(true);
        }
    });

    it("explain when a children function is called again", () => {
        for (const path of ["concepts/composition", "concepts/performance"]) {
            expect(docsPage(path), path).toContain("useCallback");
        }
    });

    it("explain when a Vue slot is called again: a stable slot, and what makes one unstable", () => {
        for (const path of ["concepts/composition", "concepts/performance"]) {
            const vue = viewOf(docsPage(path), "vue");
            expect(vue, path).not.toContain("useCallback");
            expect(vue, path).toMatch(/\bstable\b/);
            expect(vue, path).toContain("$stable: true");
        }
    });

    it("explain when an Angular view renders again: a view of its own per entity, signals, and the containing template's check", () => {
        for (const path of ["concepts/composition", "concepts/performance"]) {
            const angular = viewOf(docsPage(path), "angular");
            expect(angular, path).not.toContain("useCallback");
            expect(angular, path).toContain("view of its own");
            expect(angular, path).toMatch(/\bsignals?\b/);
            expect(angular, path).toMatch(/writes nothing/);
        }
    });

    it("state no size or timing limit on the performance page, and how to keep children functions stable", () => {
        // light and fast is a habit, not a number (guidelines, revised 2026-11-29)
        const mdx = docsPage("concepts/performance");
        expect(mdx).not.toMatch(/\bbudgets?\b|\d+ ?KB|\d+ ?ms\b/i);
        expect(mdx).toContain("useCallback");
        expect(mdx).toContain("bundle guard");
    });
});

describe("the core reference", () => {
    const commands = core
        .createGanttModel({ version: 1, tasks: [] }, { features: allFeatures })
        .get("commands");
    const commandsPage = page("commands");

    /** The part of the commands page about one command: from its `###` to the next heading. */
    function commandSection(name: string): string {
        const heading = `### \`${name}\``;
        const start = commandsPage.indexOf(heading);
        if (start < 0) return "";
        const rest = commandsPage.slice(start + heading.length);
        const end = rest.search(/^#{2,3} /m);
        return end < 0 ? rest : rest.slice(0, end);
    }

    it("has a generated section for every command of the registry, with every payload and result field", () => {
        expect(commandsPage).toContain("Generated from");
        expect(commands.length).toBeGreaterThan(20);
        for (const info of commands) {
            const text = commandSection(info.name);
            expect(text, `### \`${info.name}\` on api/commands.mdx`).not.toBe(
                "",
            );
            const rows = tableRowNames(text);
            for (const schema of [info.payloadSchema, info.resultSchema]) {
                for (const field of Object.keys(schema.properties ?? {})) {
                    expect(rows.has(field), `${info.name}.${field}`).toBe(true);
                }
            }
        }
    });

    it("documents the command bus and every error code", () => {
        const mdx = page("command-bus");
        for (const method of [
            "run",
            "dispatch",
            "can",
            "check",
            "use",
            "subscribe",
            "get",
            "is",
        ]) {
            expect(mdx, `model.${method}`).toContain(`model.${method}`);
        }
        expect(mdx).toContain("`batch`");
        expect(mdx).toContain('model.get("commands")');
        const source = read(join(CORE_SRC, "commands/types.ts"));
        const union =
            /export type CommandErrorCode =([^;]+);/.exec(source)?.[1] ?? "";
        const codes = [...union.matchAll(/"(\w+)"/g)].map((m) => m[1] ?? "");
        expect(codes.length).toBeGreaterThan(5);
        for (const code of codes)
            expect(mdx, `error code ${code}`).toContain(`\`${code}\``);
    });

    it("mentions every export of the core on an API page", () => {
        const coreIndex = read(join(CORE_SRC, "index.ts"));
        const names = namedExports(coreIndex).map((entry) => entry.name);
        expect(coreIndex).not.toMatch(/export \* from/);
        expect(names.length).toBeGreaterThan(80);
        const pages = readdirSync(API)
            .filter((file) => file.endsWith(".mdx"))
            .map((file) => read(join(API, file)));
        const missing = names.filter(
            (name) => !pages.some((mdx) => mentions(mdx, name)),
        );
        expect(missing, "exports no API page mentions").toEqual([]);
    });

    it("has a table row for every field of the JSON types", () => {
        const document = read(join(CORE_SRC, "document/types.ts"));
        const rows = tableRowNames(page("json-document"));
        let checked = 0;
        for (const name of [
            "TaskFlags",
            "TaskFields",
            "GanttLink",
            "GanttRange",
            "WorkingTimeSettings",
            "GanttSettings",
            "GanttDocument",
        ]) {
            const fields = interfaceFields(document, name)?.fields ?? [];
            expect(fields.length, name).toBeGreaterThan(0);
            for (const field of fields) {
                checked++;
                expect(rows.has(field), `${name}.${field}`).toBe(true);
            }
        }
        // `kind` and `data` come from the registry, outside the interfaces' braces
        expect(rows.has("kind") && rows.has("data")).toBe(true);
        expect(checked).toBeGreaterThan(30);
    });

    it("documents every member of the engine, of its options, of its host and of its adapter", () => {
        const engine = read(join(CORE_SRC, "engine/gantt-engine.ts"));
        const host = read(join(CORE_SRC, "engine/host.ts"));
        const engineMembers = members(engine, "GanttEngine<");
        expect(engineMembers.sort()).toEqual(
            [
                "adapter",
                "can",
                "check",
                "get",
                "is",
                "model",
                "run",
                "subscribe",
            ].sort(),
        );
        const rows = tableRowNames(page("engine"));
        const all = [
            ...engineMembers,
            ...members(engine, "GanttEngineOptions"),
            ...members(host, "EngineHost"),
            ...members(engine, "EngineAdapter"),
        ];
        expect(all.length).toBeGreaterThan(15);
        for (const member of all) {
            expect(rows.has(member), `${member} on api/engine.mdx`).toBe(true);
        }
    });

    it("lists every key of the engine's run, get and is, and every engine event", () => {
        const engine = read(join(CORE_SRC, "engine/gantt-engine.ts"));
        const types = read(join(CORE_SRC, "engine/types.ts"));
        const mdx = page("engine");
        const keys = [
            ...registryKeys(engine, "EngineQueries"),
            ...registryKeys(engine, "EngineActions"),
            "task-focused",
            "rtl",
            ...[...types.matchAll(/readonly type: "([\w-]+)"/g)].map(
                (m) => m[1] ?? "",
            ),
            ...Object.values(core.FEATURE_KEYS).flatMap(
                (owned) => (owned as { engineGet?: string[] }).engineGet ?? [],
            ),
        ];
        expect(keys.length).toBeGreaterThan(18);
        for (const key of keys) {
            expect(mentionsKey(mdx, key), `"${key}" on api/engine.mdx`).toBe(
                true,
            );
        }
    });

    it("lists every key of the model's get and is, and every member of the model", () => {
        const types = read(join(CORE_SRC, "model/types.ts"));
        const mdx = page("model");
        const keys = [
            ...registryKeys(types, "CoreQueries"),
            ...registryKeys(types, "CoreQuestions"),
        ];
        expect(keys.length).toBeGreaterThan(25);
        for (const key of keys) {
            expect(mentionsKey(mdx, key), `"${key}" on api/model.mdx`).toBe(
                true,
            );
        }
        const model = members(types, "GanttModel<");
        expect(model.sort()).toEqual(
            [
                "can",
                "check",
                "dispatch",
                "get",
                "is",
                "run",
                "state",
                "subscribe",
                "use",
            ].sort(),
        );
        const rows = tableRowNames(mdx);
        const options = members(
            read(join(CORE_SRC, "model/gantt-model.ts")),
            "GanttModelOptions",
        );
        for (const member of [...model, ...options]) {
            expect(rows.has(member), `${member} on api/model.mdx`).toBe(true);
        }
    });

    it("documents every feature, its options and its names", () => {
        const mdx = page("features");
        const rows = tableRowNames(mdx);
        for (const [entry, factory] of FEATURE_ENTRIES) {
            expect(mdx, factory).toContain(`\`${factory}(`);
            expect(mdx, entry).toContain(`@fragiola/gantt/${entry}`);
            const source = read(join(CORE_SRC, entry, "index.ts"));
            const options = /export interface (\w+Options)\b/.exec(source)?.[1];
            if (!options) continue;
            for (const field of interfaceFields(source, options)?.fields ??
                []) {
                expect(rows.has(field), `${options}.${field}`).toBe(true);
            }
        }
        for (const name of Object.keys(core.FEATURE_KEYS)) {
            expect(mdx, `feature "${name}"`).toContain(`\`"${name}"\``);
        }
    });
});

// a sanity check on the helpers the tests above rely on
describe("the reference helpers", () => {
    it("cut a page at its ## headings", () => {
        const mdx = "## Props\n\n| `a` | x |\n\n## State\n\n| `b` | y |\n";
        expect([...tableRowNames(section(mdx, "Props") ?? "")]).toEqual(["a"]);
        expect(relative(ROOT, API)).toBe(join("site", "docs", "api"));
    });

    it("read an interface's fields and bases", () => {
        const source =
            "export interface AProps<T extends X = Y>\n    extends DivPrimitiveProps<AState> {\n    a?: number;\n    readonly b: string;\n}\n";
        expect(interfaceFields(source, "AProps")).toEqual({
            fields: ["a", "b"],
            extendsNames: ["DivPrimitiveProps"],
        });
    });

    it("slug a heading as the site does", () => {
        expect(slug("Common props")).toBe("common-props");
        expect(slug("`useRow`")).toBe("userow");
    });
});
