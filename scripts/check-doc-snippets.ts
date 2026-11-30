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
// `@lucide/angular`, `@playwright/test`) are declared as modules of any type. `json`, `css`, `html` and `bash` blocks
// are not compiled (an Angular `html` block is a template without its component).
//
// A block that is a fragment on purpose (a call without its setup) opts out with an MDX comment,
// `{/* nocheck */}`, on the line before its fence: the check lists and counts the opt-outs. The
// fence itself takes only a language and a title (the export contract, §3.4), and the site shows
// no MDX comment.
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
}

/** The languages compiled, by framework (`shared`: outside any `<Framework>`). */
const COMPILED: Record<Framework | "shared", readonly string[]> = {
    shared: ["ts", "tsx"],
    react: ["ts", "tsx"],
    vue: ["ts", "vue"],
    angular: ["ts"],
};

/** The opt-out marker: the line before a block's fence. */
export const NOCHECK = "{/* nocheck */}";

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
            open = {
                fence: fence[1],
                lang: fence[2] ?? "",
                ...(fence[3] ? { title: fence[3] } : {}),
                line: index + 2,
                nocheck: previous === NOCHECK,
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
}

/** The file name of a block in its project. */
function fileOf(snippet: Snippet, taken: Set<string>): string {
    const ext =
        snippet.lang === "vue" ? "vue" : snippet.lang === "tsx" ? "tsx" : "ts";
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

export interface CheckResult {
    /** the problems: `page:line: message` */
    readonly problems: string[];
    readonly compiled: number;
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
                const file = join(folder, fileOf(snippet, taken));
                writeFileSync(join(dir, file), snippet.code);
                written.push({ file, snippet });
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
                ? `site/docs/${hit.snippet.page}:${hit.snippet.line + Number(match[2]) - 1}`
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
            `nocheck: site/docs/${s.page}:${s.line} (${s.framework ?? "shared"})`,
        );
    console.log(
        `check-doc-snippets: ${result.compiled} blocks compiled, ${result.nocheck.length} opted out (nocheck), ${result.other} not code to compile`,
    );
    if (result.problems.length) {
        for (const problem of result.problems) console.error(problem);
        process.exit(1);
    }
}
