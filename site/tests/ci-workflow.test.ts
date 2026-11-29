// The CI workflow's shape (guidelines repository.md#ci), as tests: its triggers, its jobs and their
// steps, the size gate and the bench report, and no browser install. Shaped like Calendar's
// (fragiola/calendar, site/tests/ci-workflow.test.ts), same author and licence.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const workflow = read(".github/workflows/ci.yml");

/** The workflow's top-level `on:` events. */
function triggers(source: string): string[] {
    const block = /^on:\n((?:[ \t]+.*\n|\n)*)/m.exec(source)?.[1] ?? "";
    return [...block.matchAll(/^ {2}([a-z_]+):/gm)].flatMap((match) =>
        match[1] === undefined ? [] : [match[1]],
    );
}

/** The workflow's jobs, by id: each one's display name and its body. */
function jobs(source: string): Map<string, { name: string; body: string }> {
    const block = source.slice(source.search(/^jobs:\n/m));
    const found = new Map<string, { name: string; body: string }>();
    const parts = block.split(/^ {2}(?=[a-z][\w-]*:\n)/m).slice(1);
    for (const part of parts) {
        const id = /^([a-z][\w-]*):/.exec(part)?.[1];
        if (id === undefined) continue;
        found.set(id, {
            name: /^ {4}name: (.+)$/m.exec(part)?.[1] ?? "",
            body: part,
        });
    }
    return found;
}

/** The `run:` commands of a job's steps, in order (a block's first line). */
function runs(body: string): string[] {
    return [...body.matchAll(/^ +(?:- )?run: (?:\|\n\s+)?(.+)$/gm)].map(
        (match) => match[1]?.trim() ?? "",
    );
}

/** The `@playwright/test` versions the apps pin. */
function playwrightVersions(): Set<string> {
    const apps = ["apps/playground", "examples/shared", "examples/react"];
    return new Set(
        apps
            .filter((dir) => existsSync(join(root, dir, "package.json")))
            .map(
                (dir) =>
                    (
                        JSON.parse(read(`${dir}/package.json`)) as {
                            devDependencies?: Record<string, string>;
                        }
                    ).devDependencies?.["@playwright/test"],
            )
            .filter((version): version is string => version !== undefined),
    );
}

describe("the CI workflow", () => {
    it("runs on pull requests and on a manual run only (no push before the www trigger)", () => {
        expect(triggers(workflow)).toEqual([
            "pull_request",
            "workflow_dispatch",
        ]);
    });

    it("has the Checks, Package, Changesets and Changes jobs", () => {
        expect([...jobs(workflow)].map(([id, job]) => [id, job.name])).toEqual([
            ["checks", "Checks"],
            ["package", "Package"],
            ["changesets", "Changesets"],
            ["changes", "Changes"],
        ]);
    });

    it("checks, typechecks, tests, builds, gates the size, then reports the benches", () => {
        const checks = jobs(workflow).get("checks")?.body ?? "";
        expect(runs(checks)).toEqual([
            "pnpm install --frozen-lockfile",
            "pnpm check",
            "pnpm typecheck",
            "pnpm test",
            "pnpm build",
            "pnpm size",
            "pnpm bench | tee bench.txt",
        ]);
        expect(checks).toContain('>> "$GITHUB_STEP_SUMMARY"');
    });

    it("makes `pnpm size` a gate over size-budgets.json, and `pnpm bench` vitest's bench", () => {
        const scripts = (
            JSON.parse(read("package.json")) as {
                scripts: Record<string, string>;
            }
        ).scripts;
        expect(scripts.size).toContain("node scripts/size-budgets.ts");
        expect(scripts.bench).toMatch(/^vitest bench --run\b/);
    });

    it("packs the packages, checks changesets on pull requests, and selects the E2E suites", () => {
        const all = jobs(workflow);
        expect(runs(all.get("package")?.body ?? "")).toContain(
            "pnpm check:package",
        );
        expect(all.get("changesets")?.body).toContain(
            "if: github.event_name == 'pull_request' && !startsWith(github.head_ref, 'changeset-release/')",
        );
        expect(all.get("changesets")?.body).toContain(
            'pnpm changeset status --since="origin/$BASE_REF"',
        );
        expect(all.get("changes")?.body).toContain(
            "node scripts/e2e-suites.ts --diff HEAD^1",
        );
        expect(all.get("changes")?.body).toContain("fetch-depth: 2");
    });

    it("never installs Playwright's browsers, and runs its image at the pinned version", () => {
        expect(workflow).not.toContain("playwright install");
        const versions = playwrightVersions();
        for (const match of workflow.matchAll(
            /mcr\.microsoft\.com\/playwright:v([\d.]+)-noble/g,
        )) {
            expect(versions.has(match[1] ?? "")).toBe(true);
        }
    });
});
