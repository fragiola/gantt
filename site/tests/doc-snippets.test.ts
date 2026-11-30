import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
    checkSnippets,
    kindOf,
    snippetsOf,
} from "../../scripts/check-doc-snippets.ts";

// `pnpm test` compiles every TypeScript block of the docs (scripts/check-doc-snippets.ts): React's
// with tsc, Vue's with vue-tsc, Angular's with ngc and strict templates. These pin the reading of a
// page, the check on a planted broken block, and the docs themselves.

const PAGE = `---
title: A page
---

\`\`\`ts title="plan.ts"
export const plan = { version: 1 } as const;
\`\`\`

<Framework name="react">

\`\`\`tsx
import { plan } from "./plan";
\`\`\`

</Framework>

<Framework name="vue">

{/* nocheck */}
\`\`\`vue
<template><Gantt.Row /></template>
\`\`\`

</Framework>

\`\`\`json
{ "version": 1 }
\`\`\`
`;

describe("the docs' blocks", () => {
    it("reads each block with its language, its title, its framework and its opt-out", () => {
        const blocks = snippetsOf("guides/page.mdx", PAGE);
        expect(
            blocks.map((b) => [
                b.lang,
                b.title,
                b.framework,
                b.line,
                kindOf(b),
            ]),
        ).toEqual([
            ["ts", "plan.ts", undefined, 6, "compiled"],
            ["tsx", undefined, "react", 12, "compiled"],
            ["vue", undefined, "vue", 21, "nocheck"],
            ["json", undefined, undefined, 27, "other"],
        ]);
        expect(blocks[1]?.code).toBe('import { plan } from "./plan";\n');
    });

    it("fails on a planted broken block, naming its page and line", () => {
        const docs = mkdtempSync(join(tmpdir(), "gantt-doc-snippets-"));
        try {
            mkdirSync(join(docs, "guides"));
            writeFileSync(
                join(docs, "guides", "broken.mdx"),
                [
                    "# Broken",
                    "",
                    '<Framework name="react">',
                    "",
                    "```tsx",
                    'import { Gantt } from "@fragiola/gantt-react";',
                    "",
                    '<Gantt.Root modle={1} aria-label="Plan" />;',
                    "```",
                    "",
                    "</Framework>",
                    "",
                    "```ts",
                    'import { createGanttModel } from "@fragiola/gantt";',
                    "",
                    'createGanttModel({ version: 1, tasks: [], links: [] }).run("task.nope", {});',
                    "```",
                    "",
                ].join("\n"),
            );
            const result = checkSnippets(docs, ".doc-snippets-planted");
            expect(result.compiled).toBe(2);
            expect(result.problems.length).toBeGreaterThan(0);
            expect(
                result.problems.some((p) =>
                    p.startsWith("site/docs/guides/broken.mdx:8: react: TS"),
                ),
            ).toBe(true);
            expect(
                result.problems.some((p) =>
                    p.startsWith("site/docs/guides/broken.mdx:16: react: TS"),
                ),
            ).toBe(true);
        } finally {
            rmSync(docs, { recursive: true, force: true });
        }
    }, 120_000);

    it("compiles every block of the docs that does not opt out, and counts the opt-outs", () => {
        const result = checkSnippets(
            join(import.meta.dirname, "..", "docs"),
            ".doc-snippets-docs",
        );
        expect(result.problems).toEqual([]);
        expect(result.compiled).toBeGreaterThan(100);
        // the fragments on purpose: listed by the script, counted here (a new one is a decision)
        expect(result.nocheck).toHaveLength(32);
    }, 300_000);
});
