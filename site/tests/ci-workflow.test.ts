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
    it("runs on pull requests, manual runs and pushes to main", () => {
        expect(triggers(workflow)).toEqual([
            "pull_request",
            "push",
            "workflow_dispatch",
        ]);
        expect(workflow).toMatch(/^ {2}push:\n {4}branches: \[main\]\n/m);
    });

    it("has the Checks, Package, Changesets, Changes, E2E, Site export and Trigger www build jobs", () => {
        expect([...jobs(workflow)].map(([id, job]) => [id, job.name])).toEqual([
            ["checks", "Checks"],
            ["package", "Package"],
            ["changesets", "Changesets"],
            ["changes", "Changes"],
            ["e2e-playground", "E2E (playground)"],
            ["e2e-examples", "E2E (examples ${{ matrix.framework }})"],
            ["site-export", "Site export"],
            ["trigger-www-build", "Trigger www build"],
        ]);
    });

    it("runs only the www trigger on a push to main: every other job skips a push", () => {
        const all = jobs(workflow);
        const condition = (body: string) => /^ {4}if: (.+)$/m.exec(body)?.[1];
        const needs = (body: string) =>
            (/^ {4}needs: (.+)$/m.exec(body)?.[1] ?? "")
                .replace(/[[\]]/g, "")
                .split(",")
                .map((need) => need.trim())
                .filter((need) => need !== "");
        const skips = (c: string | undefined) =>
            c === "github.event_name != 'push'" ||
            c?.startsWith("github.event_name == 'pull_request' &&") === true;
        for (const [id, job] of all) {
            const c = condition(job.body);
            if (id === "trigger-www-build") {
                expect(c).toBe(
                    "github.event_name == 'push' && github.ref == 'refs/heads/main'",
                );
                continue;
            }
            // skipped on a push itself, or needs a job that is (a skipped need skips it)
            const needsOne = needs(job.body).some((need) =>
                skips(condition(all.get(need)?.body ?? "")),
            );
            expect(skips(c) || needsOne, `${id} runs on a push`).toBe(true);
            if (!skips(c)) {
                expect(c ?? "", id).not.toMatch(
                    /always\(\)|cancelled\(\)|failure\(\)/,
                );
            }
            // a pull request runs it as before: nothing but the trigger asks for a push
            expect(c ?? "", id).not.toContain("== 'push'");
        }
        // a job condition is one line: a block scalar would hide it from the check
        expect(workflow).not.toMatch(/^ {4}if: [>|]/m);
    });

    it("exports the site the way www builds it, and dispatches project-updated to www, skipped without the secret", () => {
        const all = jobs(workflow);
        expect(runs(all.get("site-export")?.body ?? "")).toContain(
            'pnpm site:export --base /gantt --out "$RUNNER_TEMP/site-export"',
        );
        const trigger = all.get("trigger-www-build")?.body ?? "";
        expect(trigger).toContain("repos/fragiola/www/dispatches");
        expect(trigger).toContain("event_type=project-updated");
        expect(trigger).toContain("client_payload[slug]=gantt");
        expect(trigger).toContain("client_payload[sha]=$GITHUB_SHA");
        // the job itself runs no repository code: no checkout, no install
        expect(trigger).not.toContain("actions/checkout");
        expect(trigger).toMatch(
            /WWW_DISPATCH_TOKEN: \$\{\{ secrets\.WWW_DISPATCH_TOKEN \}\}/,
        );
        // skipped, not failed, without the secret
        expect(trigger).toContain("if: env.WWW_DISPATCH_TOKEN != ''");
        expect(trigger).toContain("GH_TOKEN: ${{ env.WWW_DISPATCH_TOKEN }}");
    });

    it("runs the playground's and the examples' E2E jobs in Playwright's image, as user 1001, after Changes", () => {
        const all = jobs(workflow);
        for (const id of ["e2e-playground", "e2e-examples"]) {
            const body = all.get(id)?.body ?? "";
            expect(body, id).toMatch(
                /container:\n\s+image: mcr\.microsoft\.com\/playwright:v1\.65\.1-noble\n\s+options: --user 1001/,
            );
            expect(body, id).toContain("needs: changes");
        }
        expect(runs(all.get("e2e-examples")?.body ?? "")).toContain(
            'pnpm --filter "./packages/*" build',
        );
        expect(playwrightVersions()).toEqual(new Set(["1.65.1"]));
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
