// The docs' code check: every TypeScript code block of the docs compiles, so the API the docs show
// cannot drift from the packages'. Each page's blocks are written into a scratch project per
// framework, inside that framework's package (its dependencies, its sources through the source
// condition), and typechecked by that framework's compiler: `tsc` (TypeScript 7) for React's
// `tsx` and `ts` blocks and for the shared `ts` blocks (outside any `<Framework>`), `vue-tsc` for
// Vue's `vue` and `ts` blocks, `ngc` with strict templates for Angular's `ts` blocks. A block with
// a `title="…"` is that file (`./plan` imports `plan.ts`), one without a title a file of its own;
// a page's shared blocks are part of each framework's project. A page that imports `./plan`
// without a `plan.ts` of its own gets the docs' plan (`getting-started/first-gantt.mdx`'s), and one
// that imports `./features` without one a `features.ts` of `zoom()` (the feature those pages
// name). The libraries the docs show beside the Gantt's (`lucide-react`, `@lucide/vue`,
// `@lucide/angular`, `@playwright/test`) are declared as modules of any type. `json`, `css` and
// `bash` blocks are not compiled.
//
// Fragments compile inside a generated host. A block that continues a part's context (a bar's
// children using its row's `task`, a template without its `<script>`) is marked
// `{/* fragment */}` on the line before its fence: the host declares the names a part's context
// gives (`task`, `row`, `linkId`, `cell`, `index`, the docs' `plan` and `model`, `Gantt` in a Vue
// template; {@link CONTEXT}) that the block uses and does not declare itself. An Angular `html`
// block is always a template without its component: it is compiled with strict templates as the
// template of a generated standalone component that imports `GANTT`, its members the same names.
// A block that cannot compile even so opts out with `{/* nocheck: <reason> */}`: the check lists
// and counts the opt-outs, and an opt-out without a reason is a problem. The fence itself takes
// only a language and a title (the export contract, §3.4), and the site shows no MDX comment.
//
//   node scripts/check-doc-snippets.ts [--docs <dir>]
//
// Exits non-zero when a block does not compile, naming its page and line.
import { spawnSync } from "node:child_process";
import {
    mkdirSync,
    readdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { stripVTControlCharacters } from "node:util";

const root = join(import.meta.dirname, "..");

export type Framework = "react" | "vue" | "angular";

/** A code block of a page. */
export interface Snippet {
    /** the page, relative to the docs (`guides/linking.mdx`) */
    readonly page: string;
    /** the line of its first code line in the page */
    readonly line: number;
    /** the `<Framework>` it is in (none: every framework's) */
    readonly framework: Framework | undefined;
    readonly lang: string;
    readonly title: string | undefined;
    readonly code: string;
    /** it opted out: the nocheck comment before its fence */
    readonly nocheck: boolean;
    /** why it opted out (the marker's reason; empty: none given) */
    readonly reason: string;
    /** it continues a part's context: compiled inside the host (the fragment marker, an `html` block) */
    readonly fragment: boolean;
}

/** The languages compiled, by framework (`shared`: outside any `<Framework>`). */
const COMPILED: Record<Framework | "shared", readonly string[]> = {
    shared: ["ts", "tsx"],
    react: ["ts", "tsx"],
    vue: ["ts", "vue"],
    angular: ["ts", "html"],
};

/** The opt-out marker, `nocheck: <reason>` in an MDX comment, on the line before a block's fence. */
const NOCHECK = /^\{\/\*\s*nocheck\s*(?::\s*(.*?))?\s*\*\/\}$/;

/** The fragment marker: the line before a block's fence. */
export const FRAGMENT = "{/* fragment */}";

/** Every fenced code block of a page's source, with the `<Framework>` it is in. */
export function snippetsOf(page: string, source: string): Snippet[] {
    const snippets: Snippet[] = [];
    let framework: Framework | undefined;
    let open:
        | {
              fence: string;
              lang: string;
              title?: string;
              line: number;
              nocheck: boolean;
              reason: string;
              fragment: boolean;
          }
        | undefined;
    let previous = "";
    let body: string[] = [];
    source.split("\n").forEach((text, index) => {
        if (open) {
            if (
                text.trim().startsWith(open.fence) &&
                !text.trim().slice(open.fence.length).trim()
            ) {
                snippets.push({
                    page,
                    line: open.line,
                    framework,
                    lang: open.lang,
                    title: open.title,
                    code: `${body.join("\n")}\n`,
                    nocheck: open.nocheck,
                    reason: open.reason,
                    fragment: open.fragment,
                });
                open = undefined;
            } else body.push(text);
            return;
        }
        const fence =
            /^\s*(`{3,}|~{3,})(\w[\w+-]*)?(?:\s+title="([^"]*)")?\s*$/.exec(
                text,
            );
        if (fence?.[1]) {
            const nocheck = NOCHECK.exec(previous);
            const lang = fence[2] ?? "";
            open = {
                fence: fence[1],
                lang,
                ...(fence[3] ? { title: fence[3] } : {}),
                line: index + 2,
                nocheck: Boolean(nocheck),
                reason: nocheck?.[1] ?? "",
                fragment:
                    previous === FRAGMENT ||
                    (lang === "html" && framework === "angular"),
            };
            body = [];
            return;
        }
        const tag = /^\s*<Framework\s+name="(\w+)"\s*>/.exec(text);
        if (tag) framework = tag[1] as Framework;
        else if (/^\s*<\/Framework>/.test(text)) framework = undefined;
        if (text.trim()) previous = text.trim();
    });
    return snippets;
}

/** Whether a block is compiled (its language, in its framework), and whether it opted out. */
export function kindOf(snippet: Snippet): "compiled" | "nocheck" | "other" {
    if (!COMPILED[snippet.framework ?? "shared"].includes(snippet.lang))
        return "other";
    return snippet.nocheck ? "nocheck" : "compiled";
}

/** The pages of a docs directory and their blocks. */
export function readSnippets(docs: string): Snippet[] {
    const pages: string[] = [];
    const walk = (dir: string) => {
        for (const entry of readdirSorted(dir)) {
            const path = join(dir, entry.name);
            if (entry.isDirectory()) walk(path);
            else if (entry.name.endsWith(".mdx")) pages.push(path);
        }
    };
    walk(docs);
    return pages.flatMap((path) =>
        snippetsOf(
            relative(docs, path).split(sep).join("/"),
            readFileSync(path, "utf-8"),
        ),
    );
}

const readdirSorted = (dir: string) =>
    readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
        a.name.localeCompare(b.name),
    );

/** How each framework's project is checked: the package it is written into, and its compiler. */
const COMPILERS: Record<
    Framework,
    { package: string; bin: string; args: string[] }
> = {
    react: { package: "packages/react", bin: "tsc", args: ["--noEmit"] },
    vue: { package: "packages/vue", bin: "vue-tsc", args: ["--noEmit"] },
    angular: { package: "packages/angular", bin: "ngc", args: ["--noEmit"] },
};

/** A file written for a block, and where it came from. */
interface Written {
    readonly file: string;
    readonly snippet: Snippet;
    /** the host's lines inserted before the block's line `at` (0: at its start) */
    readonly at: number;
    readonly inserted: number;
}

/**
 * The names a part's context gives a fragment, and how the generated host declares each, by
 * framework (React's for the shared blocks too); `__` is the core's types. A name is declared only
 * when the block uses it and does not declare or import it itself.
 */
export const CONTEXT: Record<Framework, Readonly<Record<string, string>>> = {
    react: {
        task: "declare const task: __.GanttTask;",
        row: "declare const row: __.Row & ((task: __.GanttTask, row: __.Row) => __React.ReactNode);",
        link: "declare const link: (linkId: string) => __React.ReactNode;",
        linkId: "declare const linkId: string;",
        index: "declare const index: number;",
        cell: "declare const cell: __.ScaleCell;",
        scaleRow:
            "declare const scaleRow: (row: __.ScaleRow, index: number) => __React.ReactNode;",
        scaleCell:
            "declare const scaleCell: (cell: __.ScaleCell) => __React.ReactNode;",
        plan: "declare const plan: __.GanttDocumentInput;",
        model: "declare const model: __.GanttModel<__.AnyTypes>;",
        Types: "type Types = __.AnyTypes;",
    },
    vue: {
        Gantt: 'import { Gantt } from "@fragiola/gantt-vue";',
        task: "const task = undefined as unknown as __.GanttTask;",
        row: "const row = undefined as unknown as __.Row;",
        linkId: "const linkId = undefined as unknown as string;",
        index: "const index = undefined as unknown as number;",
        cell: "const cell = undefined as unknown as __.ScaleCell;",
        plan: "const plan = undefined as unknown as __.GanttDocumentInput;",
        model: "const model = undefined as unknown as __.GanttModel<__.AnyTypes>;",
        Types: "type Types = __.AnyTypes;",
    },
    angular: {
        task: "readonly task = undefined as unknown as __.GanttTask;",
        row: "readonly row = undefined as unknown as __.Row;",
        linkId: "readonly linkId = undefined as unknown as string;",
        index: "readonly index = undefined as unknown as number;",
        cell: "readonly cell = undefined as unknown as __.ScaleCell;",
        model: "readonly model = createGanttModel({ version: 1, tasks: [] });",
        // the members the pages' prose gives the app's component
        label: 'label(cell: __.ScaleCell): string { return cell.parts.map((part) => part.value).join(""); }',
        indent: "indent(level: number): string { return `pl-${Math.min(level, 6) * 4}`; }",
        owner: 'readonly owner = signal("");',
    },
};

/** The names of {@link CONTEXT} a block uses and does not declare or import itself. */
function freeNames(framework: Framework, code: string): string[] {
    return Object.keys(CONTEXT[framework]).filter((name) => {
        const used = new RegExp(`(?<![\\w$.\\-])${name}\\b(?![-:])`).test(
            code.replace(/<!--[\s\S]*?-->|\/\/.*$/gm, ""),
        );
        const declared =
            new RegExp(
                `(?:\\{[^}]*\\b${name}\\b[^}]*\\}|\\[[^\\]]*\\b${name}\\b[^\\]]*\\])\\s*=(?!=)`,
            ).test(code) ||
            new RegExp(
                `\\b(?:const|let|var|function|class|type|interface)\\s+${name}\\b`,
            ).test(code) ||
            new RegExp(`import\\s[^;]*?\\b${name}\\b[^;]*?from`).test(code);
        return used && !declared;
    });
}

/** A fragment's file in its host: the block with the host's declarations inserted. */
function hosted(snippet: Snippet): {
    code: string;
    at: number;
    inserted: number;
} {
    // a `ts`/`tsx` fragment is a module whatever the framework: React's table declares its names
    const table: Framework = snippet.lang === "vue" ? "vue" : "react";
    const names = freeNames(table, snippet.code);
    const declarations = names.map((name) => CONTEXT[table][name] as string);
    if (table === "vue") {
        const lines = snippet.code.split("\n");
        const script = lines.findIndex((line) =>
            /^<script\b(?=[^>]*\bsetup\b)[^>]*>/.test(line.trim()),
        );
        const host = [
            'import type * as __ from "@fragiola/gantt";',
            ...declarations,
        ];
        if (script >= 0) {
            lines.splice(script + 1, 0, ...host);
            return {
                code: lines.join("\n"),
                at: script + 1,
                inserted: host.length,
            };
        }
        const wrapped = ['<script setup lang="ts">', ...host, "</script>"];
        return {
            code: `${wrapped.join("\n")}\n${snippet.code}`,
            at: 0,
            inserted: wrapped.length,
        };
    }
    const host = [
        'import type * as __ from "@fragiola/gantt";',
        'import type * as __React from "react";',
        ...declarations,
        // a block without an import is a module too: its declarations stay its own
        "export {};",
    ];
    return {
        code: `${host.join("\n")}\n${snippet.code}`,
        at: 0,
        inserted: host.length,
    };
}

/** An Angular `html` block's component: the template is the block's file (`templateUrl`). */
function angularHost(snippet: Snippet, template: string): string {
    const members = freeNames("angular", snippet.code).map(
        (name) => `    ${CONTEXT.angular[name]}`,
    );
    return `import { Component, signal } from "@angular/core";
import type * as __ from "@fragiola/gantt";
import { createGanttModel, GANTT } from "@fragiola/gantt-angular";

void signal;
void createGanttModel;

@Component({ selector: "doc-snippet", imports: [GANTT], templateUrl: "./${template}" })
export class DocSnippet {
${members.join("\n")}
}
`;
}

/** The file name of a block in its project. */
function fileOf(snippet: Snippet, taken: Set<string>): string {
    const ext =
        snippet.lang === "vue" || snippet.lang === "html"
            ? snippet.lang
            : snippet.lang === "tsx"
              ? "tsx"
              : "ts";
    let name = snippet.title ?? `snippet-${snippet.line}.${ext}`;
    // a title shown twice on a page (a file, then the file again with a change): its own name
    if (taken.has(name)) name = name.replace(/(\.\w+)$/, `-${snippet.line}$1`);
    taken.add(name);
    return name;
}

/** The libraries the docs show beside the Gantt's: modules of any type. */
const SHIMS = `declare module "lucide-react";
declare module "@lucide/vue";
declare module "@lucide/angular";
declare module "@playwright/test";
`;

/** The modules a page may import without defining them: the docs' plan, and `zoom()`'s features. */
function fallbacksOf(docs: string): Record<string, string> {
    const plan = readSnippets(docs).find(
        (s) =>
            s.page === "getting-started/first-gantt.mdx" &&
            s.title === "plan.ts",
    );
    return {
        ...(plan ? { plan: plan.code } : {}),
        features: `import { zoom } from "@fragiola/gantt/zoom";

export const features = [zoom()] as const;
`,
    };
}

/** The block's line of a line of its written file (a host's line: the block's line it is before). */
function lineIn(written: Written, line: number): number {
    if (written.file.endsWith(".component.ts")) return 1;
    const { at, inserted } = written;
    if (line <= at) return line;
    return Math.max(at + 1, line - inserted);
}

export interface CheckResult {
    /** the problems: `page:line: message` */
    readonly problems: string[];
    readonly compiled: number;
    /** the compiled blocks that are fragments, in a generated host */
    readonly fragments: number;
    readonly nocheck: Snippet[];
    readonly other: number;
}

/** Compiles the blocks of a docs directory; `scratch` names the scratch projects' folder. */
export function checkSnippets(
    docs: string,
    scratch = `.doc-snippets-${process.pid}`,
): CheckResult {
    const snippets = readSnippets(docs);
    const fallbacks = fallbacksOf(docs);
    const compiled = snippets.filter((s) => kindOf(s) === "compiled");
    const problems: string[] = [];
    for (const s of snippets) {
        if (s.nocheck && !s.reason)
            problems.push(
                `site/docs/${s.page}:${s.line}: an opt-out needs a reason: {/* nocheck: <reason> */}`,
            );
    }
    for (const framework of ["react", "vue", "angular"] as const) {
        const pages = new Map<string, Snippet[]>();
        for (const snippet of compiled) {
            if (snippet.framework !== framework && snippet.framework) continue;
            pages.set(snippet.page, [
                ...(pages.get(snippet.page) ?? []),
                snippet,
            ]);
        }
        // a page whose blocks are all shared is React's only: the shared blocks use the core
        for (const [page, list] of pages) {
            const own = list.some((s) => s.framework === framework);
            const anyFramework = compiled.some(
                (s) => s.page === page && s.framework !== undefined,
            );
            if (!own && (anyFramework || framework !== "react"))
                pages.delete(page);
        }
        if (pages.size === 0) continue;
        const { package: pkg, bin, args } = COMPILERS[framework];
        const dir = join(root, pkg, scratch);
        rmSync(dir, { recursive: true, force: true });
        const written: Written[] = [];
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, "shims.d.ts"), SHIMS);
        for (const [page, list] of pages) {
            const folder = page.replace(/\.mdx$/, "").replaceAll("/", "--");
            const taken = new Set<string>();
            mkdirSync(join(dir, folder), { recursive: true });
            for (const snippet of list) {
                const name = fileOf(snippet, taken);
                const file = join(folder, name);
                if (snippet.lang === "html") {
                    // the template as it is, and its generated component beside it
                    writeFileSync(join(dir, file), snippet.code);
                    const host = join(folder, `${name}.component.ts`);
                    writeFileSync(join(dir, host), angularHost(snippet, name));
                    written.push({ file, snippet, at: 0, inserted: 0 });
                    written.push({ file: host, snippet, at: 0, inserted: 0 });
                    continue;
                }
                const { code, at, inserted } = snippet.fragment
                    ? hosted(snippet)
                    : { code: snippet.code, at: 0, inserted: 0 };
                writeFileSync(join(dir, file), code);
                written.push({ file, snippet, at, inserted });
            }
            for (const [module, code] of Object.entries(fallbacks)) {
                const imported = list.some((s) =>
                    s.code.includes(`from "./${module}"`),
                );
                if (imported && !taken.has(`${module}.ts`))
                    writeFileSync(join(dir, folder, `${module}.ts`), code);
            }
        }
        writeFileSync(
            join(dir, "tsconfig.json"),
            JSON.stringify(
                {
                    extends: "../tsconfig.json",
                    // a block shows one thing: what it declares and does not use is fine
                    compilerOptions: {
                        noUnusedLocals: false,
                        noUnusedParameters: false,
                    },
                    include: ["**/*.ts", "**/*.tsx", "**/*.vue"],
                },
                null,
                4,
            ),
        );
        const run = spawnSync(
            join(root, pkg, "node_modules", ".bin", bin),
            ["-p", join(dir, "tsconfig.json"), ...args],
            { cwd: join(root, pkg), encoding: "utf-8" },
        );
        // without ngc's and vue-tsc's colours
        const output = stripVTControlCharacters(`${run.stdout}${run.stderr}`);
        let mapped = 0;
        for (const match of output.matchAll(
            /^(.+?)[(:](\d+)[,:](\d+)\)?(?::| -) error (TS\d+|NG\d+): (.+)$/gm,
        )) {
            const at = relative(dir, join(root, pkg, match[1] as string));
            const hit = written.find(
                (w) => w.file === at || at.endsWith(w.file),
            );
            const where = hit
                ? `site/docs/${hit.snippet.page}:${hit.snippet.line + lineIn(hit, Number(match[2])) - 1}`
                : match[1];
            problems.push(`${where}: ${framework}: ${match[4]} ${match[5]}`);
            mapped++;
        }
        if (run.status !== 0 && mapped === 0)
            problems.push(`${framework}: ${bin} failed:\n${output.trim()}`);
        rmSync(dir, { recursive: true, force: true });
    }
    return {
        problems,
        compiled: compiled.length,
        fragments: compiled.filter((s) => s.fragment).length,
        nocheck: snippets.filter((s) => kindOf(s) === "nocheck"),
        other: snippets.filter((s) => kindOf(s) === "other").length,
    };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
    const at = process.argv.indexOf("--docs");
    const docs =
        at > 0 ? (process.argv[at + 1] as string) : join(root, "site", "docs");
    const result = checkSnippets(docs);
    for (const s of result.nocheck)
        console.log(
            `nocheck: site/docs/${s.page}:${s.line} (${s.framework ?? "shared"}): ${s.reason || "no reason"}`,
        );
    console.log(
        `check-doc-snippets: ${result.compiled} blocks compiled (${result.fragments} in a host), ${result.nocheck.length} opted out (nocheck), ${result.other} not code to compile`,
    );
    if (result.problems.length) {
        for (const problem of result.problems) console.error(problem);
        process.exit(1);
    }
}
