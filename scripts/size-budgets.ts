// The size gate (guidelines: architecture/size-and-performance.md#enforcement). Reads
// size-budgets.json at the root (a built entry → its budget in bytes, minified + gzip) and exits
// non-zero when an entry is over its budget, or when a budgeted entry is not built. Run by
// `pnpm size`, after `pnpm build`, and in CI's Checks job: a gate, never a report.
//
// What an entry costs is what an app that imports it ships. The entry is bundled the way an app's
// bundler does it (the build's own rolldown: its chunks hoisted into one scope, so the import and
// export statements between them are gone), minified, and gzipped:
//
// - a package's main entry (`dist/index.js`): its bundle;
// - any other entry (a feature, `dist/drag.js`): what it adds to the main entry, the bundle of
//   both less the main entry's bundle (an app importing a feature already ships the main entry).
//
// A bare import (a package: the framework, or the core an adapter depends on) is external: an
// adapter's entry is measured without the core and the framework, which have their own budgets.
import {
    appendFileSync,
    existsSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { gzipSync } from "node:zlib";

const root = join(import.meta.dirname, "..");

/** size-budgets.json: a built entry, relative to the root, → its budget in bytes (min + gzip). */
export type Budgets = Readonly<Record<string, number>>;

/** Bundles and minifies built entries (absolute paths) as one app would ship them. */
export type Bundle = (entries: readonly string[]) => Promise<string>;

/** An entry measured against its budget. */
export interface Measured {
    readonly entry: string;
    readonly bytes: number;
    readonly budget: number;
}

/** The gzip size of code, at the level a server compresses static files with. */
export const gzipped = (code: string): number =>
    gzipSync(code, { level: 9 }).length;

/** Each budgeted entry measured (`exists` says whether a built file is there). */
export async function measure(
    budgets: Budgets,
    bundle: Bundle,
    exists: (path: string) => boolean = (path) => existsSync(join(root, path)),
): Promise<Measured[]> {
    const out: Measured[] = [];
    for (const [entry, budget] of Object.entries(budgets)) {
        const main = join(dirname(entry), "index.js");
        if (!exists(entry) || !exists(main)) {
            out.push({ entry, budget, bytes: Number.NaN });
            continue;
        }
        const alone = gzipped(await bundle([join(root, main)]));
        const bytes =
            basename(entry) === "index.js"
                ? alone
                : gzipped(await bundle([join(root, main), join(root, entry)])) -
                  alone;
        out.push({ entry, budget, bytes });
    }
    return out;
}

/** What is over budget, or not built: one line each. */
export function overBudget(measured: readonly Measured[]): string[] {
    return measured.flatMap(({ entry, bytes, budget }) =>
        Number.isNaN(bytes)
            ? [`${entry}: not built`]
            : bytes > budget
              ? [`${entry}: ${bytes} B is over its budget of ${budget} B`]
              : [],
    );
}

/** The markdown table of the measures. */
export function table(measured: readonly Measured[]): string {
    const kb = (bytes: number) => `${(bytes / 1024).toFixed(2)} KB`;
    return [
        "### Size budgets (bundled, min + gzip)",
        "",
        "| entry | size | budget | used |",
        "| --- | --- | --- | --- |",
        ...measured.map(
            ({ entry, bytes, budget }) =>
                `| ${entry} | ${Number.isNaN(bytes) ? "not built" : kb(bytes)} | ${kb(budget)} | ${Number.isNaN(bytes) ? "" : `${Math.round((bytes / budget) * 100)}%`} |`,
        ),
        "",
    ].join("\n");
}

/** Whether an import names a package (external to the measure), not a file. */
export const isPackage = (id: string): boolean =>
    !/^[./]/.test(id) && !/^[A-Za-z]:[\\/]/.test(id);

/** The build's rolldown (through the tsdown the core builds with), as a {@link Bundle}. */
async function rolldownBundle(): Promise<Bundle> {
    const fromPackage = createRequire(
        join(root, "packages", "core", "package.json"),
    );
    const fromTsdown = createRequire(fromPackage.resolve("tsdown"));
    const { rolldown } = (await import(fromTsdown.resolve("rolldown"))) as {
        rolldown(options: {
            input: string;
            logLevel: string;
            external: (id: string) => boolean;
        }): Promise<{
            generate(options: { format: string; minify: boolean }): Promise<{
                output: readonly { code?: string }[];
            }>;
        }>;
    };
    return async (entries) => {
        const dir = mkdtempSync(join(tmpdir(), "gantt-size-"));
        try {
            const input = join(dir, "entry.js");
            writeFileSync(
                input,
                entries
                    .map(
                        (entry, i) =>
                            `export * as e${i} from ${JSON.stringify(entry)};`,
                    )
                    .join("\n"),
            );
            const bundle = await rolldown({
                input,
                logLevel: "silent",
                external: isPackage,
            });
            const { output } = await bundle.generate({
                format: "esm",
                minify: true,
            });
            return output.map((chunk) => chunk.code ?? "").join("\n");
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    };
}

async function main() {
    const budgets = JSON.parse(
        readFileSync(join(root, "size-budgets.json"), "utf8"),
    ) as Budgets;
    const measured = await measure(budgets, await rolldownBundle());
    const report = table(measured);
    process.stdout.write(report);
    if (process.env.GITHUB_STEP_SUMMARY)
        appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
    const problems = overBudget(measured);
    if (problems.length > 0) {
        console.error(
            `An entry is over its size budget (size-budgets.json; raising a budget is the maintainer's decision, recorded in AGENTS.md):\n${problems.join("\n")}`,
        );
        process.exit(1);
    }
    console.log(`size-budgets: ${measured.length} entries within budget`);
}

// only when run, not when a test imports it
if (import.meta.main) {
    await main();
}
