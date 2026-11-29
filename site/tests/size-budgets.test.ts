// `pnpm size` runs scripts/size-budgets.ts after the build: a gate over size-budgets.json. These pin
// the gate itself on planted builds, with a planted bundler (the real one is the build's rolldown).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
    type Bundle,
    gzipped,
    isPackage,
    measure,
    overBudget,
    table,
} from "../../scripts/size-budgets.ts";

const root = join(import.meta.dirname, "../..");

/** Code that gzips badly: `n` pseudo-random letters. */
function noise(n: number, seed = 1): string {
    let x = seed;
    let out = "";
    for (let i = 0; i < n; i++) {
        x = (x * 1103515245 + 12345) % 2147483648;
        out += String.fromCharCode(97 + (x % 26));
    }
    return `export const s = "${out}";`;
}

/** A planted build: each entry's bundle is its planted code, joined. */
const planted =
    (files: Record<string, string>): Bundle =>
    async (entries) =>
        entries
            .map((entry) => files[entry.slice(root.length + 1)] ?? "")
            .join("\n");
const exists = (files: Record<string, string>) => (path: string) =>
    path in files;

describe("the size gate", () => {
    it("budgets every entry of the Epic's table, in bytes of min + gzip", () => {
        const budgets = JSON.parse(
            readFileSync(join(root, "size-budgets.json"), "utf8"),
        ) as Record<string, number>;
        expect(budgets).toEqual({
            "packages/core/dist/index.js": 17 * 1024,
            "packages/core/dist/drag.js": 3 * 1024,
            "packages/core/dist/linking.js": 2.5 * 1024,
            "packages/core/dist/reorder.js": 2.5 * 1024,
            "packages/core/dist/scheduling.js": 4 * 1024,
            "packages/core/dist/working-time.js": 2 * 1024,
            "packages/core/dist/zoom.js": 1.5 * 1024,
            "packages/core/dist/critical-path.js": 1.5 * 1024,
            "packages/core/dist/selection.js": 1.5 * 1024,
            "packages/core/dist/baselines.js": 1 * 1024,
            // the React adapter (Epic #10): the core and React excluded
            "packages/react/dist/index.js": 6 * 1024,
            "packages/react/dist/selection.js": 1024,
            "packages/react/dist/drag.js": 1024,
            "packages/react/dist/linking.js": 1024,
            "packages/react/dist/zoom.js": 1024,
            "packages/react/dist/working-time.js": 1024,
            "packages/react/dist/scheduling.js": 1024,
            "packages/react/dist/critical-path.js": 1024,
            "packages/react/dist/baselines.js": 1024,
            "packages/react/dist/reorder.js": 1024,
        });
    });

    it("leaves a package import out of an entry's measure (an adapter's core and framework)", () => {
        expect(isPackage("react")).toBe(true);
        expect(isPackage("react/jsx-runtime")).toBe(true);
        expect(isPackage("@fragiola/gantt")).toBe(true);
        expect(isPackage("@fragiola/gantt/drag")).toBe(true);
        expect(isPackage("./render-COb80yqJ.js")).toBe(false);
        expect(isPackage("/abs/packages/react/dist/index.js")).toBe(false);
    });

    it("fails a planted over-budget main entry, and passes it within budget", async () => {
        const files = { "packages/core/dist/index.js": noise(4000) };
        const size = gzipped(files["packages/core/dist/index.js"]);
        const over = await measure(
            { "packages/core/dist/index.js": size - 1 },
            planted(files),
            exists(files),
        );
        expect(overBudget(over)).toEqual([
            `packages/core/dist/index.js: ${size} B is over its budget of ${size - 1} B`,
        ]);
        const within = await measure(
            { "packages/core/dist/index.js": size },
            planted(files),
            exists(files),
        );
        expect(overBudget(within)).toEqual([]);
        expect(table(within)).toContain("| packages/core/dist/index.js |");
    });

    it("counts a feature entry as what it adds to the main entry's bundle", async () => {
        const files = {
            "packages/core/dist/index.js": noise(2000, 1),
            "packages/core/dist/drag.js": noise(3000, 2),
        };
        const [drag] = await measure(
            { "packages/core/dist/drag.js": 1 },
            planted(files),
            exists(files),
        );
        const both = gzipped(
            `${files["packages/core/dist/index.js"]}\n${files["packages/core/dist/drag.js"]}`,
        );
        expect(drag?.bytes).toBe(
            both - gzipped(files["packages/core/dist/index.js"]),
        );
        expect(overBudget(drag ? [drag] : [])).toHaveLength(1);
    });

    it("fails a budgeted entry that is not built", async () => {
        expect(
            overBudget(
                await measure(
                    { "packages/core/dist/zoom.js": 100 },
                    planted({}),
                    exists({}),
                ),
            ),
        ).toEqual(["packages/core/dist/zoom.js: not built"]);
    });
});
