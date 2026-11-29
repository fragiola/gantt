// The settings and view commands (D6, D7), and `batch`. `settings.set` is allowed when readonly:
// it is how readonly is turned off.
import { rangeOk, settingsIssues } from "../document/validate-gantt";
import {
    arr,
    NULL,
    obj,
    RANGE,
    SETTINGS_FIELDS,
    STRING,
} from "../schema/fragments";
import { freeze } from "../state/state";
import { defineCommand, fail, invalid, ok } from "./define";
import { merge } from "./rules";
import type { CoreCommands } from "./types";

type P<C extends keyof CoreCommands> = CoreCommands[C]["payload"];

/** Each settings field, or null (back to its default). */
const NULLABLE_SETTINGS = Object.fromEntries(
    Object.entries(SETTINGS_FIELDS).map(([key, schema]) => [
        key,
        { anyOf: [schema, NULL] },
    ]),
) as unknown as {
    readonly [K in keyof typeof SETTINGS_FIELDS]: {
        readonly anyOf: readonly [(typeof SETTINGS_FIELDS)[K], typeof NULL];
    };
};

const RANGE_OR_NULL = { anyOf: [RANGE, NULL] } as const;

export const settingsSet = defineCommand({
    name: "settings.set",
    description:
        "Changes some settings (timeZone, locale, firstDayOfWeek, scales, cellWidth, rowHeight, snap, range, readonly, workingTime); null restores a default.",
    payloadSchema: obj({ settings: obj(NULLABLE_SETTINGS) }, ["settings"]),
    resultSchema: obj({ settings: obj(SETTINGS_FIELDS) }, ["settings"]),
    reduce({ settings }: P<"settings.set">, { d, f }) {
        const next = freeze(merge(d.settings, settings));
        const bad = invalid(
            settingsIssues(
                next as Record<string, unknown>,
                f.installed,
                "/settings",
            ),
        );
        if (bad) return bad;
        d.settings = next;
        return ok({ settings: next });
    },
});

export const viewSetRange = defineCommand({
    name: "view.set-range",
    description:
        "Sets the time range shown, over settings.range and the tasks' own range; null goes back to them.",
    payloadSchema: obj({ range: RANGE_OR_NULL }, ["range"]),
    resultSchema: obj({ range: RANGE_OR_NULL }, ["range"]),
    reduce({ range }: P<"view.set-range">, { d }) {
        if (range && !rangeOk(range, d.resolved().timeZone)) {
            return fail("invalid_payload", "must be a valid range", "/range");
        }
        d.view = freeze(range ? { range } : {});
        return ok({ range });
    },
});

export const batch = defineCommand({
    name: "batch",
    description:
        "Runs commands as one atomic step: all apply or none, with one event.",
    payloadSchema: obj(
        {
            commands: arr(
                obj(
                    {
                        command: STRING,
                        payload: { description: "its payload" },
                    },
                    ["command", "payload"],
                ),
            ),
        },
        ["commands"],
    ),
    resultSchema: obj({ results: arr({ description: "each result" }) }, [
        "results",
    ]),
    reduce({ commands }: P<"batch">, { run }) {
        const results: unknown[] = [];
        for (let i = 0; i < commands.length; i++) {
            const step = commands[i] as { command: string; payload: unknown };
            const result = run(step.command, step.payload, `/commands/${i}`);
            if (!result.ok) return result;
            results.push(result.value);
        }
        return ok({ results });
    },
});
