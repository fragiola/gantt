// A command's definition (D7): its name, a description written for an assistant choosing a tool,
// the JSON Schemas of its payload and result, and its reducer. Shaped like Calendar's
// (fragiola/calendar, packages/core/src/commands/define.ts, itself from Tree), same author and
// licence.
import type { Composed } from "../features/registry";
import type { Draft } from "../model/draft";
import type { JsonSchema, ValidationIssue } from "../schema/json-schema";
import type { CommandErrorCode, CommandResult } from "./types";

/** What a reducer can use besides its payload. */
export interface ReduceContext {
    readonly d: Draft;
    readonly f: Composed;
    /** runs a command of a batch on the same draft, through the middleware chain */
    run(command: string, payload: unknown, path: string): CommandResult;
}

/** A command: its description, its schemas and its reducer (the core's or a feature's). */
export interface CommandDefinition {
    readonly name: string;
    readonly description: string;
    readonly payloadSchema: JsonSchema;
    readonly resultSchema: JsonSchema;
    readonly reduce: (payload: never, context: ReduceContext) => CommandResult;
}

/** Declares a command, keeping its schemas' literal types for the type tests. */
export const defineCommand = <
    const P extends JsonSchema,
    const R extends JsonSchema,
    V,
>(definition: {
    readonly name: string;
    readonly description: string;
    readonly payloadSchema: P;
    readonly resultSchema: R;
    readonly reduce: (payload: V, context: ReduceContext) => CommandResult;
}): Omit<CommandDefinition, "payloadSchema" | "resultSchema"> & {
    readonly payloadSchema: P;
    readonly resultSchema: R;
} => definition as never;

/** A success. */
export const ok = <V>(value: V): { readonly ok: true; readonly value: V } => ({
    ok: true,
    value,
});

/** A failure with its code, message, path, reason and issues. */
export function fail(
    code: CommandErrorCode,
    message: string,
    path?: string,
    reason?: string,
    issues?: readonly ValidationIssue[],
): CommandResult<never> {
    const error: Record<string, unknown> = { code, message };
    if (path !== undefined) error.path = path;
    if (reason) error.reason = reason;
    if (issues) error.issues = issues;
    return { ok: false, error: error as never };
}

/** The `invalid_payload` failure of issues (the first one's message and path), if any. */
export function invalid(
    issues: readonly ValidationIssue[],
): CommandResult<never> | undefined {
    const [first] = issues;
    return (
        first && fail("invalid_payload", first.message, first.path, "", issues)
    );
}

/** A refusal by a rule of the domain: `reason` says which (`readonly`, `cycle`, …). */
export const refuse = (reason: string, id?: string): CommandResult<never> =>
    fail(
        "refused",
        `refused (${reason})${id === undefined ? "" : ` for "${id}"`}`,
        undefined,
        reason,
    );

/** The `not_found` failure of a task or a link `id`, at `path`. */
export const missing = (id: string, path: string): CommandResult<never> =>
    fail("not_found", `no task or link "${id}"`, path);
