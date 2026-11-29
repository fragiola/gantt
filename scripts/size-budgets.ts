// The size gate (guidelines: architecture/size-and-performance.md#enforcement). Reads
// size-budgets.json at the root (a built entry → its budget in bytes, minified + gzip) and exits
// non-zero when an entry is over its budget, or when a budgeted entry is not built. Run by
// `pnpm size`, after `pnpm build`, and in CI's Checks job: a gate, never a report.
//
// What an entry costs is what an app that imports it ships:
//
// - a package's main entry (`dist/index.js`): the entry and every chunk it imports, at any depth;
// - any other entry (a feature, `dist/drag.js`): the entry and the chunks it imports that the main
//   entry does not (an app importing a feature already ships the main entry), so a feature's
//   budget is what the feature adds.
//
// The files of an entry are minified one by one with the build's own minifier (rolldown's),
// joined, and gzipped once, as a bundler's output would be.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";
import { chunksOf } from "./built-files.ts";
import { loadMinify, type Minify } from "./minify.ts";

const root = join(import.meta.dirname, "..");

/** size-budgets.json: a built entry, relative to the root, → its budget in bytes (min + gzip). */
export type Budgets = Readonly<Record<string, number>>;

/** An entry measured against its budget. */
export interface Measured {
    readonly entry: string;
    readonly bytes: number;
    readonly budget: number;
    /** the built files counted, the entry first */
    readonly files: readonly string[];
}

/** The chunks a built file imports, at any depth, the file first (`read` gives a file's code). */
export function closureOf(
    file: string,
    read: (name: string) => string | undefined,
): string[] {
    const seen: string[] = [];
    const visit = (name: string) => {
        if (seen.includes(name)) return;
        const source = read(name);
        if (source === undefined) return;
        seen.push(name);
        for (const chunk of chunksOf(source)) visit(chunk);
    };
    visit(file);
    return seen;
}

/**
 * The files an entry counts: its closure, less the main entry's closure when it is not the main
 * entry (`index.js`) itself.
 */
export function filesOf(
    entry: string,
    read: (name: string) => string | undefined,
): string[] {
    const files = closureOf(entry, read);
    if (entry === "index.js") return files;
    const main = new Set(closureOf("index.js", read));
    return files.filter((file) => file === entry || !main.has(file));
}

/** The minified + gzip size of files, joined (`read` gives a file's code). */
export function bytesOf(
    files: readonly string[],
    read: (name: string) => string | undefined,
    minify: Minify,
): number {
    const code = files.map((file) => minify(file, read(file) ?? "")).join("\n");
    return gzipSync(code, { level: 9 }).length;
}

/** Each budgeted entry measured; `exists` and `readAt` read the built files (by path from root). */
export function measure(
    budgets: Budgets,
    readAt: (path: string) => string | undefined,
    minify: Minify,
): Measured[] {
    return Object.entries(budgets).map(([entry, budget]) => {
        const dir = dirname(entry);
        const read = (name: string) => readAt(join(dir, name));
        const name = entry.slice(dir.length + 1);
        const files = readAt(entry) === undefined ? [] : filesOf(name, read);
        return {
            entry,
            budget,
            files,
            bytes:
                files.length === 0 ? Number.NaN : bytesOf(files, read, minify),
        };
    });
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
        "### Size budgets (min + gzip)",
        "",
        "| entry | size | budget | used | files |",
        "| --- | --- | --- | --- | --- |",
        ...measured.map(
            ({ entry, bytes, budget, files }) =>
                `| ${entry} | ${Number.isNaN(bytes) ? "not built" : kb(bytes)} | ${kb(budget)} | ${Number.isNaN(bytes) ? "" : `${Math.round((bytes / budget) * 100)}%`} | ${files.length} |`,
        ),
        "",
    ].join("\n");
}

async function main() {
    const minify = await loadMinify();
    if (minify === undefined) {
        console.error("size-budgets: rolldown's minifier was not found");
        process.exit(1);
    }
    const budgets = JSON.parse(
        readFileSync(join(root, "size-budgets.json"), "utf8"),
    ) as Budgets;
    const readAt = (path: string) => {
        const file = join(root, path);
        return existsSync(file) ? readFileSync(file, "utf8") : undefined;
    };
    const measured = measure(budgets, readAt, minify);
    const report = table(measured);
    process.stdout.write(report);
    if (process.env.GITHUB_STEP_SUMMARY) {
        appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
    }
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
