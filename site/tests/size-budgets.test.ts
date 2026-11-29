// `pnpm size` runs scripts/size-budgets.ts after the build: a gate over size-budgets.json. These pin
// the gate itself on planted builds.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
    closureOf,
    filesOf,
    measure,
    overBudget,
    table,
} from "../../scripts/size-budgets.ts";

const root = join(import.meta.dirname, "../..");

/** A planted build, by path from the root. */
const built =
    (files: Record<string, string>) =>
    (path: string): string | undefined =>
        files[path];

const identity = (_name: string, code: string) => code;

/** Code that gzips badly: `n` pseudo-random bytes, as letters. */
function noise(n: number, seed = 1): string {
    let x = seed;
    let out = "";
    for (let i = 0; i < n; i++) {
        x = (x * 1103515245 + 12345) % 2147483648;
        out += String.fromCharCode(97 + (x % 26));
    }
    return `export const s = "${out}";`;
}

describe("the size gate", () => {
    it("budgets every entry of the Epic's table, in bytes of min + gzip", () => {
        const budgets = JSON.parse(
            readFileSync(join(root, "size-budgets.json"), "utf8"),
        ) as Record<string, number>;
        expect(budgets).toEqual({
            "packages/core/dist/index.js": 14 * 1024,
            "packages/core/dist/drag.js": 3 * 1024,
            "packages/core/dist/linking.js": 2.5 * 1024,
            "packages/core/dist/reorder.js": 2.5 * 1024,
            "packages/core/dist/scheduling.js": 4 * 1024,
            "packages/core/dist/working-time.js": 2 * 1024,
            "packages/core/dist/zoom.js": 1.5 * 1024,
            "packages/core/dist/critical-path.js": 1.5 * 1024,
            "packages/core/dist/selection.js": 1.5 * 1024,
            "packages/core/dist/baselines.js": 1 * 1024,
        });
    });

    it("counts a main entry with every chunk it imports, at any depth", () => {
        const read = built({
            "index.js": 'import { a } from "./a.js";\nexport { a };',
            "a.js": 'import { b } from "./b.js";\nexport const a = b;',
            "b.js": "export const b = 1;",
            "c.js": "export const c = 1;",
        });
        expect(closureOf("index.js", read)).toEqual([
            "index.js",
            "a.js",
            "b.js",
        ]);
        expect(filesOf("index.js", read)).toEqual(["index.js", "a.js", "b.js"]);
    });

    it("counts a feature entry without the chunks the main entry already ships", () => {
        const read = built({
            "index.js": 'import { a } from "./a.js";\nexport { a };',
            "a.js": "export const a = 1;",
            "drag.js":
                'import { a } from "./a.js";\nimport { d } from "./d.js";\nexport { a, d };',
            "d.js": "export const d = 1;",
        });
        expect(filesOf("drag.js", read)).toEqual(["drag.js", "d.js"]);
    });

    it("fails a planted over-budget build, and passes it within budget", () => {
        const files = {
            "packages/core/dist/index.js": noise(4000),
            "packages/core/dist/drag.js": "export const d = 1;",
        };
        const size = gzipSync(files["packages/core/dist/index.js"], {
            level: 9,
        }).length;
        const over = measure(
            {
                "packages/core/dist/index.js": size - 1,
                "packages/core/dist/drag.js": 1024,
            },
            built(files),
            identity,
        );
        expect(overBudget(over)).toEqual([
            `packages/core/dist/index.js: ${size} B is over its budget of ${size - 1} B`,
        ]);
        const within = measure(
            { "packages/core/dist/index.js": size },
            built(files),
            identity,
        );
        expect(overBudget(within)).toEqual([]);
        expect(table(within)).toContain("| packages/core/dist/index.js |");
    });

    it("fails a budgeted entry that is not built", () => {
        expect(
            overBudget(
                measure(
                    { "packages/core/dist/zoom.js": 100 },
                    built({}),
                    identity,
                ),
            ),
        ).toEqual(["packages/core/dist/zoom.js: not built"]);
    });
});
