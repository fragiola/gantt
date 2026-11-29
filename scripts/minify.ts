// The build's own minifier (rolldown's, through the tsdown the core builds with): what the size
// report and the size gate measure with, so a size is close to what a consumer's bundler ships.
import { createRequire } from "node:module";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");

/** Minifies one built file's code. */
export type Minify = (filename: string, code: string) => string;

/** rolldown's minifier, through the tsdown the core builds with; `undefined` when not found. */
export async function loadMinify(): Promise<Minify | undefined> {
    try {
        const fromPackage = createRequire(
            join(root, "packages", "core", "package.json"),
        );
        const fromTsdown = createRequire(fromPackage.resolve("tsdown"));
        const { minifySync } = (await import(
            fromTsdown.resolve("rolldown/experimental")
        )) as {
            minifySync: (filename: string, code: string) => { code: string };
        };
        return (filename, code) => minifySync(filename, code).code;
    } catch {
        return undefined;
    }
}
