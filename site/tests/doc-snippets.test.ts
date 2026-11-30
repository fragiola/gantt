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
// with tsc, Vue's with vue-tsc, Angular's with ngc and strict templates, its `html` templates in a
// generated component, and the fragments in a generated host. These pin the reading of a page, the
// check on planted broken blocks (a fragment, a template), the opt-out's reason, and the docs
// themselves.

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

{/* fragment */}
\`\`\`vue
<template><Gantt.Row /></template>
\`\`\`

{/* nocheck: a reason */}
\`\`\`vue
<template><Gantt.Row /></template>
\`\`\`

</Framework>

<Framework name="angular">

\`\`\`html
<div ganttRow></div>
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
                b.fragment,
                b.reason,
            ]),
        ).toEqual([
            ["ts", "plan.ts", undefined, 6, "compiled", false, ""],
            ["tsx", undefined, "react", 12, "compiled", false, ""],
            ["vue", undefined, "vue", 21, "compiled", true, ""],
            ["vue", undefined, "vue", 26, "nocheck", false, "a reason"],
            ["html", undefined, "angular", 34, "compiled", true, ""],
            ["json", undefined, undefined, 40, "other", false, ""],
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

    it("compiles fragments in a host and Angular templates in a component: planted broken ones fail, an opt-out without a reason fails", () => {
        const docs = mkdtempSync(join(tmpdir(), "gantt-doc-snippets-"));
        try {
            mkdirSync(join(docs, "api"));
            writeFileSync(
                join(docs, "api", "parts.mdx"),
                [
                    "# Parts",
                    "",
                    '<Framework name="react">',
                    "",
                    "{/* fragment */}",
                    "```tsx",
                    'import { Gantt } from "@fragiola/gantt-react";',
                    "",
                    "<Gantt.Bar>{task.id}</Gantt.Bar>;",
                    "<Gantt.Bar>{task.nope}</Gantt.Bar>;",
                    "```",
                    "",
                    "</Framework>",
                    "",
                    '<Framework name="vue">',
                    "",
                    "{/* fragment */}",
                    "```vue",
                    "<template>",
                    '    <Gantt.Cell :column="1">{{ task.id }}</Gantt.Cell>',
                    '    <Gantt.Cell :colum="task.nope" />',
                    "</template>",
                    "```",
                    "",
                    "</Framework>",
                    "",
                    '<Framework name="angular">',
                    "",
                    "```html",
                    '<div *ganttBar="let bar" [class.summary]="bar.summary">{{ task.id }}</div>',
                    '<div *ganttBar="let bar" [class.summary]="bar.sumary"></div>',
                    "```",
                    "",
                    "{/* nocheck */}",
                    "```html",
                    "<div ganttRow></div>",
                    "```",
                    "",
                    "</Framework>",
                    "",
                ].join("\n"),
            );
            const result = checkSnippets(docs, ".doc-snippets-host");
            expect(result.compiled).toBe(3);
            expect(result.fragments).toBe(3);
            const at = (line: number, framework: string) =>
                result.problems.some((p) =>
                    p.startsWith(
                        `site/docs/api/parts.mdx:${line}: ${framework}: `,
                    ),
                );
            // the broken line of each, and not the good one
            expect(at(10, "react")).toBe(true);
            expect(at(9, "react")).toBe(false);
            expect(at(21, "vue")).toBe(true);
            expect(at(20, "vue")).toBe(false);
            expect(at(31, "angular")).toBe(true);
            expect(at(30, "angular")).toBe(false);
            expect(
                result.problems.some((p) =>
                    p.startsWith(
                        "site/docs/api/parts.mdx:36: an opt-out needs a reason",
                    ),
                ),
            ).toBe(true);
        } finally {
            rmSync(docs, { recursive: true, force: true });
        }
    }, 300_000);

    it("compiles every block of the docs that does not opt out, and counts the opt-outs", () => {
        const result = checkSnippets(
            join(import.meta.dirname, "..", "docs"),
            ".doc-snippets-docs",
        );
        expect(result.problems).toEqual([]);
        expect(result.compiled).toBeGreaterThan(150);
        // the fragments and the Angular templates compile in a host
        expect(result.fragments).toBeGreaterThan(50);
        // what cannot compile even in a host: listed by the script with its reason, counted here
        // (a new one is a decision; Epic #34 left 32)
        expect(result.nocheck.map((s) => `${s.page}:${s.line}`)).toEqual([
            "guides/testing.mdx:35",
        ]);
        expect(result.nocheck.every((s) => s.reason)).toBe(true);
    }, 300_000);
});
