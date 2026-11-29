// From Calendar (fragiola/calendar, site/tests/contract.test.ts), same author and licence.
// From Primitives (fragiola/primitives, site/tests/contract.test.ts), same author and licence
// (itself from Tree's).
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
    CATEGORIES,
    CATEGORY_TITLES,
} from "../../examples/shared/src/meta-types.ts";
import { THEMES } from "../../examples/shared/src/themes/themes.ts";
import {
    additiveSince,
    type Base,
    CONTRACT_VERSION,
    contractVersion,
    contractVersionOf,
    contractVersionProblem,
    findWwwContract,
    frontmatter,
    LIMITS,
    type Site,
    validateExport,
    validateSite,
} from "../contract.ts";
import { baseProblem, readExamplesSource, readSite } from "../sources.ts";

// The export is checked in memory against the site export contract (fragiola/www CONTRACT.md,
// v1.9) as www checks it, and against what this project decided for its own pages
// (guidelines docs/site.md: Dockable's information architecture, and the landing's rules).

let site: Site;
beforeAll(async () => {
    site = await readSite();
});

/** The site with one page replaced (or added). */
const withPage = (path: string, source: string): Site => ({
    ...site,
    pages: new Map([...site.pages, [path, source]]),
});

const PAGE = (body: string) =>
    `---\ntitle: A page\ndescription: A page that exists only in this test, long enough to be a valid description.\n---\n\n${body}\n`;

describe("the site export", () => {
    it("implements contract v1.9", () => {
        expect(CONTRACT_VERSION).toBe("1.9");
    });

    it("reads the contract version from www's CONTRACT.md, the pinned one where www is absent", () => {
        const root = mkdtempSync(join(tmpdir(), "gantt-contract-"));
        const repo = join(root, "gantt", ".worktrees", "epic");
        mkdirSync(repo, { recursive: true });
        // CI: no www checked out beside the repository
        expect(findWwwContract(repo)).toBeUndefined();
        expect(contractVersion(findWwwContract(repo))).toEqual({
            version: CONTRACT_VERSION,
            source: "pinned",
        });
        // a checkout: www beside an ancestor of the worktree
        mkdirSync(join(root, "www"));
        const file = join(root, "www", "CONTRACT.md");
        writeFileSync(file, "# Site export contract, v1.9\n\nText.\n");
        expect(findWwwContract(repo)).toBe(file);
        const same = contractVersion(file);
        expect(same).toEqual({ version: "1.9", source: "www", additive: [] });
        expect(contractVersionProblem(same)).toBeUndefined();
        // www moved on: the export says so instead of exporting against an old contract
        writeFileSync(file, "# Site export contract, v1.10\n");
        expect(contractVersionProblem(contractVersion(file))).toMatch(
            /v1\.10, this export implements v1\.9/,
        );
        // or still on an older one
        writeFileSync(file, "# Site export contract, v1.8\n");
        expect(contractVersionProblem(contractVersion(file))).toMatch(
            /v1\.8, this export implements v1\.9/,
        );
        writeFileSync(file, "# Something else\n");
        expect(() => contractVersion(file)).toThrow(/no "# Site export/);
        expect(contractVersionOf("## Site export contract, v1.9")).toBe(
            undefined,
        );
    });

    it("takes a newer www contract that is additive over v1.9 as the same, and no other", () => {
        const www = (title: string, changes: string) =>
            `# Site export contract, v${title}\n\n${changes}`;
        const additive = www(
            "1.10",
            "## Changes in v1.10\n\nAdditive: a v1.9 export stays valid.\n\n## Changes in v1.9\n\nx\n",
        );
        expect(additiveSince(additive, "1.9")).toEqual(["1.10"]);
        expect(
            contractVersionProblem({
                version: "1.10",
                source: "www",
                additive: ["1.10"],
            }),
        ).toBeUndefined();
        const breaking = www(
            "1.10",
            "## Changes in v1.10\n\nRenames a field.\n",
        );
        expect(additiveSince(breaking, "1.9")).toEqual([]);
        expect(
            contractVersionProblem({
                version: "1.10",
                source: "www",
                additive: [],
            }),
        ).toMatch(/v1\.10, this export implements v1\.9/);
        expect(CONTRACT_VERSION).toBe("1.9");
    });

    it("matches www's CONTRACT.md when it is checked out", () => {
        const version = contractVersion(findWwwContract());
        if (version.source === "www") {
            expect(contractVersionProblem(version)).toBeUndefined();
        } else {
            expect(version.version).toBe(CONTRACT_VERSION);
        }
    });

    it("refuses a base other than the project's", () => {
        expect(baseProblem("/gantt", "gantt")).toBeUndefined();
        expect(baseProblem("/docs", "gantt")).toMatch(/under \/gantt only/);
        expect(baseProblem("", "gantt")).toMatch(/--base \//);
        expect(baseProblem("/gantt/x", "gantt")).toBeDefined();
    });

    it("passes its own validation", () => {
        expect(validateSite(site)).toEqual([]);
    });

    it("fails on what www rejects", () => {
        const cases: [string, RegExp][] = [
            ["See [x](/docs/nope).", /no page \/docs\/nope/],
            ["See [x](/ai/docs/mcp).", /nothing below it/],
            // v1.6 and v1.9 (§3.3): valid only when project.json declares `create` / `blocks`
            ["See [x](/create).", /no page \/create/],
            ["See [x](/blocks).", /no page \/blocks/],
            ["See [x](/blocks/forms#login).", /no page \/blocks\/forms/],
            ["See [x](../api/weeks.mdx).", /relative link/],
            ["See [x](/examples/nope).", /no example "nope"/],
            ["# A heading", /#/],
            ['<Example id="nope" />', /is not an example/],
            ['<Hero title="x" />', /landing only/],
            ['<InstallCommand item="gantt" />', /is not in r\//],
            ["<Unknown />", /not in the v1.1 vocabulary/],
        ];
        for (const [body, problem] of cases) {
            const problems = validateSite(withPage("api/rows", PAGE(body)));
            expect(problems.join("\n"), body).toMatch(problem);
        }
    });

    it("accepts the reserved /ai link, with an anchor", () => {
        const problems = validateSite(
            withPage(
                "api/rows",
                PAGE(
                    "## Agents\n\nSee [the agent](/ai) and [its setup](/ai#set-it-up).",
                ),
            ),
        );
        expect(problems).toEqual([]);
    });
});

describe("project.json", () => {
    it("declares the project", () => {
        const { project } = site;
        expect(project).toMatchObject({
            contract: 1,
            slug: "gantt",
            title: "Gantt",
            // Vue and Angular join with their Epics
            frameworks: ["react"],
            defaultFramework: "react",
            repository: "https://github.com/fragiola/gantt",
        });
        const length = [...project.description].length;
        expect(length).toBeGreaterThanOrEqual(LIMITS.description.min);
        expect(length).toBeLessThanOrEqual(LIMITS.description.max);
        expect(project.keywords?.length).toBeGreaterThanOrEqual(1);
        expect(project.keywords?.length).toBeLessThanOrEqual(8);
        for (const keyword of project.keywords ?? []) {
            expect(keyword).toBe(keyword.toLowerCase());
        }
        // nothing this project does not ship
        expect(project.registry).toBeUndefined();
        expect("create" in project).toBe(false);
        // v1.8: one base, so no bases to switch between (§2)
        expect("bases" in project).toBe(false);
        // v1.9: no Blocks page (§2)
        expect("blocks" in project).toBe(false);
    });

    it("checks bases when a project declares them (v1.8)", () => {
        const withBases = (bases: unknown): string[] =>
            validateSite({
                ...site,
                project: { ...site.project, bases: bases as Base[] },
            });
        expect(
            withBases([
                {
                    name: "primitives",
                    title: "Fragiola Primitives",
                    default: true,
                },
                { name: "base", title: "Base UI" },
            ]),
        ).toEqual([]);
        const cases: [unknown, RegExp][] = [
            [[], /2–8 bases/],
            [[{ name: "a", title: "A", default: true }], /2–8 bases/],
            [
                Array.from({ length: 9 }, (_, i) => ({
                    name: `b${i}`,
                    title: "B",
                    default: i === 0,
                })),
                /2–8 bases/,
            ],
            [
                [
                    { name: "a", title: "A", default: true },
                    { name: "a", title: "A again" },
                ],
                /"a" is listed twice/,
            ],
            [
                [
                    { name: "Base UI", title: "Base UI", default: true },
                    { name: "b", title: "B" },
                ],
                /is not a base name/,
            ],
            [
                [
                    { name: "index", title: "Index", default: true },
                    { name: "b", title: "B" },
                ],
                /is not a base name/,
            ],
            [
                [
                    { name: "a", title: "", default: true },
                    { name: "b", title: "B" },
                ],
                /"a" needs a title/,
            ],
            [
                [
                    { name: "a", title: "A" },
                    { name: "b", title: "B" },
                ],
                /exactly one base is the default, 0 are/,
            ],
            [
                [
                    { name: "a", title: "A", default: true },
                    { name: "b", title: "B", default: true },
                ],
                /exactly one base is the default, 2 are/,
            ],
        ];
        for (const [bases, problem] of cases) {
            expect(withBases(bases).join("\n"), JSON.stringify(bases)).toMatch(
                problem,
            );
        }
    });

    it("checks a non-default base's embeds and registry in an export (v1.8)", () => {
        const out = mkdtempSync(join(tmpdir(), "gantt-bases-"));
        const write = (file: string, content: string) => {
            mkdirSync(dirname(join(out, file)), { recursive: true });
            writeFileSync(join(out, file), content);
        };
        const manifest = (ids: string[]) =>
            JSON.stringify({
                files: {},
                examples: ids.map((id) => ({
                    id,
                    files: [],
                    registry: [],
                    packages: [],
                    features: [],
                })),
            });
        const html = (base: string) =>
            `<html><head><meta name="robots" content="noindex"><script src="${base}x.js"></script></head></html>`;
        write(
            "project.json",
            JSON.stringify({
                ...site.project,
                frameworks: ["react"],
                registry: { namespace: "@fragiola" },
                bases: [
                    {
                        name: "primitives",
                        title: "Fragiola Primitives",
                        default: true,
                    },
                    { name: "base", title: "Base UI" },
                ],
            }),
        );
        write("examples.json", JSON.stringify(site.examples));
        write("docs/config.json", JSON.stringify({ sections: [] }));
        write("docs/index.mdx", site.pages.get("index") ?? "");
        write("embed/react/index.html", html("/gantt/embed/react/"));
        write("embed/react/manifest.json", manifest(["a", "b"]));
        write(
            "r/index.json",
            JSON.stringify({ items: [{ name: "x" }, { name: "y" }] }),
        );
        const baseProblems = () =>
            validateExport(out, "/gantt").filter((p) => /§5\.6|§7\)/.test(p));
        expect(baseProblems()).toEqual([
            "embed/react/base/index.html is missing (§5.6)",
            "embed/react/base/manifest.json is missing (§5.6)",
            "r/base/index.json is missing (§7)",
        ]);
        // built for the default base's path, a different example, an item missing
        write("embed/react/base/index.html", html("/gantt/embed/react/"));
        write("embed/react/base/manifest.json", manifest(["a", "c"]));
        write("r/base/index.json", JSON.stringify({ items: [{ name: "x" }] }));
        expect(baseProblems()).toEqual([
            "embed/react/base/index.html was not built for /gantt/embed/react/base/ (§5.6)",
            "embed/react/base/manifest.json: the example ids differ from embed/react/manifest.json's (§5.6)",
            "r/base/index.json: the item names differ from r/index.json's (§7)",
            "r/base/x.json is missing (§7)",
        ]);
        write("embed/react/base/index.html", html("/gantt/embed/react/base/"));
        write("embed/react/base/manifest.json", manifest(["b", "a"]));
        write(
            "r/base/index.json",
            JSON.stringify({ items: [{ name: "y" }, { name: "x" }] }),
        );
        write("r/base/x.json", "{}");
        write("r/base/y.json", "{}");
        expect(baseProblems()).toEqual([]);
    });
});

describe("examples.json", () => {
    it("lists the categories of examples/shared as its levels", () => {
        expect(readExamplesSource().levels).toEqual(
            CATEGORIES.map((id) => ({ id, title: CATEGORY_TITLES[id] })),
        );
    });

    it("offers the five themes, in order, with their CSS", () => {
        expect(readExamplesSource().themes).toEqual([
            "light",
            "dark",
            "ide",
            "paper",
            "terminal",
        ]);
        expect(site.examples.themes.map((theme) => theme.name)).toEqual(
            THEMES.map((theme) => theme.name),
        );
        for (const theme of site.examples.themes) {
            expect(theme.file?.path).toBe(`_themes/${theme.name}.css`);
            expect(theme.file?.content).toContain(
                `[data-example-theme="${theme.name}"]`,
            );
        }
    });
});

describe("the landing", () => {
    const landing = () => site.pages.get("index") ?? "";
    const body = () => landing().replace(/^---[\s\S]*?\n---\n/, "");

    it("is titled after the project, in at most 60 characters", () => {
        const fields = frontmatter(landing());
        expect(fields.layout).toBe("landing");
        expect(fields.title?.startsWith("Gantt — ")).toBe(true);
        expect([...(fields.title ?? "")].length).toBeLessThanOrEqual(60);
    });

    it("has one Hero whose actions go examples, the agent (/ai), then the docs", () => {
        expect(body().match(/<Hero\b/g)).toHaveLength(1);
        const hrefs = [
            ...(/<Hero[\s\S]*?\/>/.exec(body())?.[0] ?? "").matchAll(
                /href: "([^"]+)"/g,
            ),
        ].map((match) => match[1]);
        // no GitHub action: the site's header and footer link it (Tree's landing, #80)
        expect(hrefs).toHaveLength(3);
        expect(hrefs[0]).toBe("/examples");
        expect(hrefs[1]).toBe("/ai");
        expect(hrefs[2]).toMatch(/^\/docs\//);
        expect(body()).not.toMatch(/<Hero[\s\S]*?github\.com[\s\S]*?\/>/);
        expect(body()).toContain('{ label: "Set up your agent", href: "/ai"');
    });

    it("shows a top-level showcase example right after the Hero", () => {
        const afterHero =
            body()
                .split(/<Hero[\s\S]*?\/>/)[1]
                ?.trimStart() ?? "";
        expect(afterHero).toMatch(/^<Example\b[^>]*variant="showcase"/);
    });
});

describe("the sidebar", () => {
    it("follows Dockable's IA (guidelines docs/site.md)", () => {
        expect(site.config.sections.map((section) => section.label)).toEqual([
            "Getting started",
            "Concepts",
            "Guides",
            "API: primitives (@fragiola/gantt-react)",
            "API: core (@fragiola/gantt)",
            "More",
        ]);
        const more = site.config.sections.at(-1)?.pages ?? [];
        expect(more).toEqual([
            {
                label: "Found a problem?",
                href: "https://github.com/fragiola/gantt/issues",
                external: true,
            },
        ]);
    });

    it("lists the Epic's pages", () => {
        const paths = new Set(
            site.config.sections.flatMap((section) =>
                section.pages.flatMap((entry) =>
                    "path" in entry ? [entry.path] : [],
                ),
            ),
        );
        for (const path of [
            "getting-started/introduction",
            "getting-started/installation",
            "getting-started/first-gantt",
            "getting-started/sizing",
            "getting-started/accessible-names",
            "concepts/model-and-commands",
            "concepts/model-and-engine",
            "concepts/composition",
            "concepts/primitive-contract",
            "concepts/state-attributes",
            "concepts/glossary",
            "concepts/dates-and-time",
            "concepts/time-scale",
            "concepts/virtualization",
            "concepts/features",
            "concepts/performance",
            "guides/styling-css",
            "guides/styling-tailwind",
            "guides/theming",
            "guides/drag",
            "guides/linking",
            "guides/zoom",
            "guides/working-time",
            "guides/scheduling",
            "guides/critical-path",
            "guides/baselines",
            "guides/reorder",
            "guides/selection",
            "guides/keyboard",
            "guides/rtl",
            "guides/persistence",
            "guides/undo",
            "guides/testing",
            "guides/ai-and-automation",
            "guides/large-projects",
            "api/root",
            "api/scale",
            "api/scale-row",
            "api/scale-cell",
            "api/rows",
            "api/row",
            "api/cell",
            "api/toggle",
            "api/timeline-cell",
            "api/bar",
            "api/progress",
            "api/links",
            "api/link",
            "api/resize-handle",
            "api/progress-handle",
            "api/drag-preview",
            "api/link-handle",
            "api/link-preview",
            "api/drop-indicator",
            "api/baseline",
            "api/hooks",
            "api/model",
            "api/command-bus",
            "api/commands",
            "api/json-document",
            "api/engine",
            "api/features",
        ]) {
            expect(paths.has(path), path).toBe(true);
        }
    });

    it("installs the one React package on the installation page", () => {
        const page = site.pages.get("getting-started/installation") ?? "";
        expect(page).toContain("@fragiola/gantt-react");
    });

    it("lists no gap, limitation or missing feature on a public page", () => {
        for (const [path, source] of site.pages) {
            expect(source, path).not.toMatch(
                /\b(not (yet )?(implemented|supported)|known (limits|limitations|gaps)|limitations|coming soon|TODO)\b/i,
            );
        }
    });
});
