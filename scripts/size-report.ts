// Reports the packages' bundle sizes: every `packages/*/dist/*.js` (and an Angular package's
// `dist/fesm2022/*.mjs`), raw, gzip and minified + gzip (rolldown's minifier), with the chunks each
// file imports. A report: it prints a markdown table (to `$GITHUB_STEP_SUMMARY` too, in CI) and
// exits 0; the gate is scripts/size-budgets.ts, which `pnpm size` runs next. From Calendar
// (fragiola/calendar, scripts/size-report.ts, itself from Data Grid), same author and licence.
import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { builtFiles, chunksOf } from "./built-files.ts";
import { loadMinify } from "./minify.ts";

const root = join(import.meta.dirname, "..");

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

async function main() {
    const minify = await loadMinify();
    const lines = [
        "| file | raw | gzip | min + gzip | imports |",
        "| --- | --- | --- | --- | --- |",
    ];
    for (const pkg of readdirSync(join(root, "packages"))) {
        const dist = join(root, "packages", pkg, "dist");
        if (!existsSync(dist)) {
            lines.push(`| packages/${pkg} | not built | | | |`);
            continue;
        }
        for (const name of builtFiles(dist)) {
            const source = readFileSync(join(dist, name), "utf8");
            let minified: string | undefined;
            try {
                minified = minify?.(name, source);
            } catch {
                // a report: a file the minifier cannot take shows n/a
            }
            lines.push(
                `| ${pkg}/${name} | ${kb(Buffer.byteLength(source))} | ${kb(gzipSync(source).length)} | ${minified === undefined ? "n/a" : kb(gzipSync(minified).length)} | ${chunksOf(source).join(", ")} |`,
            );
        }
    }
    const report = [
        "### Bundle sizes",
        "",
        ...lines,
        "",
        minify
            ? "min + gzip: rolldown's minifier, then gzip (a consumer's bundler gets close to it)."
            : "min + gzip: n/a (rolldown's minifier was not found).",
        "",
    ].join("\n");
    process.stdout.write(report);
    const summary = process.env.GITHUB_STEP_SUMMARY;
    if (summary) appendFileSync(summary, report);
}

// a report, never a gate: whatever fails, the gate (size-budgets.ts) still runs
await main().catch((error: unknown) => {
    console.error("size report failed:", error);
});
