// Writes site/docs/api/commands.mdx from the command catalogue, so the reference cannot drift from
// the code: each command's description, its payload and result fields (from its JSON Schemas), and
// an example as JSON, run on a sample project (an example the bus refuses as malformed fails the
// script). With `--check`, fails instead when the committed page differs. Shaped like Calendar's
// (fragiola/calendar, packages/core/scripts/generate-command-docs.ts), same author and licence.
//
// It reads the built package (`dist/`, `pnpm --filter @fragiola/gantt build`). A feature's commands
// get their own section, with the feature to install.
//
//   node packages/core/scripts/generate-command-docs.ts [--check]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

interface JsonSchema {
    readonly description?: string;
    readonly type?: string;
    readonly properties?: Record<string, JsonSchema>;
    readonly required?: readonly string[];
    readonly enum?: readonly unknown[];
    readonly const?: unknown;
    readonly items?: JsonSchema;
    readonly anyOf?: readonly JsonSchema[];
    readonly minimum?: number;
    readonly maximum?: number;
}

interface CommandInfo {
    readonly name: string;
    readonly description: string;
    readonly payloadSchema: JsonSchema;
    readonly resultSchema: JsonSchema;
}

interface Model {
    get(key: "commands"): readonly CommandInfo[];
    dispatch(input: unknown): {
        readonly ok: boolean;
        readonly error?: { code: string; message: string; path?: string };
    };
}

interface Core {
    createGanttModel(
        json?: unknown,
        options?: { now?: () => number; features?: readonly unknown[] },
    ): Model;
}

const ROOT = join(import.meta.dirname, "../../..");
const OUT = join(ROOT, "site/docs/api/commands.mdx");
const DIST = join(import.meta.dirname, "../dist");

/** The features, in the order of their sections: subpath, factory, title. */
const FEATURES: readonly [string, string, string][] = [
    ["selection", "selection", "Selection"],
    ["reorder", "reorder", "Reorder"],
    ["baselines", "baselines", "Baselines"],
    ["zoom", "zoom", "Zoom"],
    ["scheduling", "scheduling", "Scheduling"],
    ["working-time", "workingTime", "Working time"],
    ["critical-path", "criticalPath", "Critical path"],
    ["drag", "drag", "Drag"],
    ["linking", "linking", "Linking"],
];

/** The sections of the core's commands, by name prefix. */
const GROUPS: readonly [string, string][] = [
    ["Tasks", "task."],
    ["Links", "link."],
    ["Settings and view", "settings."],
    ["Settings and view", "view."],
    ["Batches", "batch"],
];

/** The sample project every example runs on. */
const SAMPLE = {
    version: 1,
    tasks: [
        { id: "design", type: "summary" },
        {
            id: "sketch",
            parentId: "design",
            type: "task",
            start: "2026-12-01",
            end: "2026-12-04",
        },
        {
            id: "review",
            parentId: "design",
            type: "task",
            start: "2026-12-04",
            end: "2026-12-08",
        },
        { id: "launch", type: "milestone", start: "2026-12-15" },
    ],
    links: [
        {
            id: "sketch-review",
            fromTaskId: "sketch",
            toTaskId: "review",
            type: "finish-to-start",
        },
    ],
};

/** Each command's example payload. */
const EXAMPLES: Record<string, unknown> = {
    "task.add": {
        task: { type: "task", start: "2026-12-08", end: "2026-12-10" },
        to: { parentId: "design" },
    },
    "task.update": { taskId: "sketch", fields: { progress: 0.5 } },
    "task.move": { taskId: "review", delta: { days: 2 } },
    "task.resize": { taskId: "review", edge: "end", to: "2026-12-10" },
    "task.set-progress": { taskId: "sketch", progress: 1 },
    "task.remove": { taskId: "review" },
    "task.set-expanded": { taskId: "design", expanded: false },
    "task.set-data": { taskId: "sketch", data: { owner: "ana" } },
    "task.set-flags": { taskId: "launch", flags: { movable: false } },
    "link.add": {
        link: {
            fromTaskId: "review",
            toTaskId: "launch",
            type: "finish-to-start",
        },
    },
    "link.update": {
        linkId: "sketch-review",
        fields: { type: "start-to-start" },
    },
    "link.remove": { linkId: "sketch-review" },
    "settings.set": {
        settings: { timeZone: "America/Sao_Paulo", cellWidth: 32 },
    },
    "view.set-range": { range: { start: "2026-11-01", end: "2027-01-01" } },
    batch: {
        commands: [
            {
                command: "task.move",
                payload: { taskId: "sketch", delta: { days: 1 } },
            },
            {
                command: "task.move",
                payload: { taskId: "review", delta: { days: 1 } },
            },
        ],
    },
    "selection.set": { taskIds: ["sketch", "review"] },
    "task.reorder": { taskId: "review", to: { parentId: "design", index: 0 } },
    "task.indent": { taskId: "launch" },
    "task.outdent": { taskId: "review" },
    "task.set-baseline": { taskId: "sketch" },
    "project.set-baseline": {},
    "zoom.set": { level: 0 },
    "zoom.in": {},
    "zoom.out": { anchor: "2026-12-05" },
    "project.schedule": {},
};

/** A schema's type, as the table shows it. */
function typeOf(schema: JsonSchema): string {
    if (schema.anyOf) return schema.anyOf.map(typeOf).join(" \\| ");
    if (schema.const !== undefined)
        return `\`${JSON.stringify(schema.const)}\``;
    if (schema.enum)
        return schema.enum
            .map((value) => `\`${JSON.stringify(value)}\``)
            .join(" \\| ");
    if (schema.type === "array")
        return `${schema.items ? typeOf(schema.items) : "any"}[]`;
    return schema.type ?? "any";
}

/** The rows of a fields table: `name`, its type, required, its description. */
function rows(schema: JsonSchema, prefix = ""): string[] {
    if (schema.anyOf && !schema.type) {
        return schema.anyOf.flatMap((option, i) =>
            rows(option, prefix).map((row) =>
                i > 0 ? row.replace(/^\| /, "| or ") : row,
            ),
        );
    }
    return Object.entries(schema.properties ?? {}).flatMap(([name, field]) => {
        const required = schema.required?.includes(name) ? "yes" : "";
        const row = `| \`${prefix}${name}\` | ${typeOf(field)} | ${required} | ${field.description ?? ""} |`;
        return field.type === "object" &&
            field.properties &&
            Object.keys(field.properties).length
            ? [row, ...rows(field, `${prefix}${name}.`)]
            : [row];
    });
}

function section(command: CommandInfo, model: Model): string {
    const example = EXAMPLES[command.name];
    if (example === undefined)
        throw new Error(`no example for ${command.name}`);
    const result = model.dispatch({ command: command.name, payload: example });
    if (!result.ok && result.error?.code === "invalid_payload") {
        throw new Error(
            `${command.name}'s example is malformed: ${result.error.message} at ${result.error.path}`,
        );
    }
    return [
        `### \`${command.name}\``,
        "",
        command.description,
        "",
        "| payload field | type | required | |",
        "| --- | --- | --- | --- |",
        ...rows(command.payloadSchema),
        "",
        "| result field | type | | |",
        "| --- | --- | --- | --- |",
        ...rows(command.resultSchema),
        "",
        "```json",
        JSON.stringify({ command: command.name, payload: example }),
        "```",
        "",
    ].join("\n");
}

async function page(): Promise<string> {
    const core = (await import(
        pathToFileURL(join(DIST, "index.js")).href
    )) as Core;
    const now = () => Date.UTC(2026, 11, 1, 12);
    const plain = core.createGanttModel(SAMPLE, { now });
    const lines = [
        "---",
        "title: Commands",
        "description: Every command of the Gantt model and of its features, with its payload, its result and an example, generated from the catalogue.",
        "---",
        "",
        'Generated from `model.get("commands")` by `packages/core/scripts/generate-command-docs.ts`: do not edit by hand. Every command runs through `model.run(command, payload)` or, as untrusted JSON, `model.dispatch({ command, payload })`, and returns `{ ok: true, value }` or `{ ok: false, error }`.',
        "",
    ];
    let group = "";
    for (const command of plain.get("commands")) {
        const title =
            GROUPS.find(([, prefix]) => command.name.startsWith(prefix))?.[0] ??
            "Other";
        if (title !== group) {
            lines.push(`## ${title}`, "");
            group = title;
        }
        lines.push(section(command, plain));
    }
    const core_names = new Set(
        plain.get("commands").map((command) => command.name),
    );
    for (const [subpath, factory, title] of FEATURES) {
        const entry = (await import(
            pathToFileURL(join(DIST, `${subpath}.js`)).href
        )) as Record<
            string,
            | (() => {
                  commands?: readonly unknown[];
                  requires?: readonly string[];
              })
            | undefined
        >;
        const make = entry[factory];
        if (!make)
            throw new Error(`dist/${subpath}.js exports no ${factory}()`);
        const feature = make();
        if (!feature.commands?.length) continue;
        const needs = (feature.requires ?? []).map((name) => {
            const found = FEATURES.find(([, f]) => f === name);
            return found ? found : undefined;
        });
        const extras = await Promise.all(
            needs.map(async (need) => {
                if (!need) return undefined;
                const module = (await import(
                    pathToFileURL(join(DIST, `${need[0]}.js`)).href
                )) as Record<string, () => unknown>;
                return module[need[1]]?.();
            }),
        );
        const model = core.createGanttModel(SAMPLE, {
            now,
            features: [...extras.filter(Boolean), feature],
        });
        lines.push(
            `## ${title}`,
            "",
            `With \`${factory}()\` from \`@fragiola/gantt/${subpath}\` installed.`,
            "",
        );
        for (const command of model.get("commands")) {
            if (!core_names.has(command.name))
                lines.push(section(command, model));
        }
    }
    return `${lines.join("\n").trimEnd()}\n`;
}

const text = await page();
if (process.argv.includes("--check")) {
    const committed = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
    if (committed !== text) {
        console.error(
            "site/docs/api/commands.mdx is out of date: run `pnpm --filter @fragiola/gantt generate:commands`",
        );
        process.exit(1);
    }
    console.log(
        "check:commands: site/docs/api/commands.mdx matches the catalogue",
    );
} else {
    mkdirSync(dirname(OUT), { recursive: true });
    writeFileSync(OUT, text);
    console.log(`wrote ${OUT.slice(ROOT.length + 1)}`);
}
