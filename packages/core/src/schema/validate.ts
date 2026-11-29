// The validator of the JSON Schema subset (`json-schema.ts`): every problem of a value, each at its
// JSON pointer. It never throws, whatever the value. A pointer is joined only for an issue: a load
// validates every field of every task.
import type { JsonSchema, ValidationIssue } from "./json-schema";

/** A JSON object: not an array, not null. */
export const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

/** Appends a key to a JSON pointer. */
export const at = (path: string, key: string | number): string =>
    `${path}/${String(key).replace(/~/g, "~0").replace(/\//g, "~1")}`;

/** Whether `v` is of a schema `type`. */
function typed(type: string, v: unknown): boolean {
    switch (type) {
        case "string":
            return typeof v === "string";
        case "object":
            return isObject(v);
        case "array":
            return Array.isArray(v);
        case "number":
            return Number.isFinite(v);
        case "integer":
            return Number.isInteger(v);
        case "boolean":
            return typeof v === "boolean";
        default:
            return v === null;
    }
}

const patterns = new Map<string, RegExp>();

/** Every problem of `value` against `schema`, at pointers under `path`. */
export function validate(
    schema: JsonSchema,
    value: unknown,
    path = "",
): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const keys: (string | number)[] = [];
    const fail = (message: string) =>
        issues.push({ path: keys.reduce<string>(at, path), message });
    const check = (s: JsonSchema, v: unknown): void => {
        if (s.anyOf) {
            const tries = s.anyOf.map((option) =>
                validate(option, v, keys.reduce<string>(at, path)),
            );
            if (!tries.some((found) => found.length === 0)) {
                // the alternative with the fewest problems says best what is wrong
                issues.push(
                    ...tries.reduce((a, b) => (b.length < a.length ? b : a)),
                );
            }
            return;
        }
        if (s.const !== undefined && v !== s.const)
            fail(`must be ${JSON.stringify(s.const)}`);
        if (s.enum && !s.enum.includes(v as never)) {
            fail(
                `must be one of ${s.enum.map((e) => JSON.stringify(e)).join(", ")}`,
            );
        }
        const type = s.type;
        if (type && !typed(type, v)) {
            fail(`must be ${/^[aoi]/.test(type) ? "an" : "a"} ${type}`);
            return;
        }
        if (typeof v === "string") {
            if (s.minLength !== undefined && v.length < s.minLength)
                fail("must not be empty");
            if (s.pattern) {
                let pattern = patterns.get(s.pattern);
                if (!pattern) {
                    pattern = new RegExp(s.pattern);
                    patterns.set(s.pattern, pattern);
                }
                if (!pattern.test(v))
                    fail(`must be ${s.description ?? "well formed"}`);
            }
        }
        if (typeof v === "number") {
            if (s.minimum !== undefined && v < s.minimum)
                fail(`must be at least ${s.minimum}`);
            if (s.maximum !== undefined && v > s.maximum)
                fail(`must be at most ${s.maximum}`);
        }
        if (Array.isArray(v) && s.items) {
            for (let i = 0; i < v.length; i++) {
                keys.push(i);
                check(s.items, v[i]);
                keys.pop();
            }
        }
        if (isObject(v)) {
            const extra = s.additionalProperties ?? true;
            for (const key of s.properties || extra !== true
                ? Object.keys(v)
                : []) {
                const property =
                    s.properties?.[key] ??
                    (extra === false ? undefined : extra);
                keys.push(key);
                if (property === undefined) fail("is not allowed");
                else if (property !== true) check(property, v[key]);
                keys.pop();
            }
            for (const key of s.required ?? []) {
                if (v[key] === undefined)
                    issues.push({
                        path: at(keys.reduce<string>(at, path), key),
                        message: "is required",
                    });
            }
        }
    };
    check(schema, value);
    return issues;
}
