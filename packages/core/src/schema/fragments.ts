// The schema pieces the document and the commands share, written through small builders (every
// byte of the main entry counts) that keep their literal types for the type tests. Each command's
// schema stays self-contained for an assistant reading it. A pattern only shapes a value: the
// dates' strict parsers check it.

/** A JSON Schema object of `properties`, `required` among them, and no other key. */
export interface ObjectSchema<P, R extends readonly string[]> {
    readonly type: "object";
    readonly properties: P;
    readonly required: R;
    readonly additionalProperties: false;
}

/** An object of `properties`, `required` among them, no other key. */
export function obj<const P>(properties: P): ObjectSchema<P, readonly []>;
export function obj<const P, const R extends readonly string[]>(
    properties: P,
    required: R,
): ObjectSchema<P, R>;
export function obj(properties: unknown, required: readonly string[] = []) {
    return {
        type: "object",
        properties,
        required,
        additionalProperties: false,
    };
}

/** An array of `items`. */
export const arr = <const I>(
    items: I,
): { readonly type: "array"; readonly items: I } => ({
    type: "array",
    items,
});

export const NULL = { type: "null" } as const;

/** `schema`, or `null`. */
export const orNull = <const S>(
    schema: S,
): { readonly anyOf: readonly [S, typeof NULL] } => ({ anyOf: [schema, NULL] });

export const STRING = { type: "string" } as const;
export const BOOLEAN = { type: "boolean" } as const;
export const INTEGER = { type: "integer" } as const;
export const ID = { type: "string", minLength: 1 } as const;
export const IDS = arr(ID);

export const VALUE = {
    type: "string",
    description: "YYYY-MM-DD, or an RFC 3339 date-time with its offset",
} as const;

export const DATA = { description: "the app's data (any JSON)" } as const;

export const UNIT = {
    enum: ["hour", "day", "week", "month", "quarter", "year"],
} as const;

export const SCALE_ROW = obj(
    { unit: UNIT, step: { type: "integer", minimum: 1 } },
    ["unit", "step"],
);

export const RANGE = obj({ start: VALUE, end: VALUE }, ["start", "end"]);

export const FLAGS = {
    editable: BOOLEAN,
    movable: BOOLEAN,
    resizable: BOOLEAN,
    linkable: BOOLEAN,
    deletable: BOOLEAN,
} as const;

export const TASK_TYPE = { enum: ["task", "summary", "milestone"] } as const;

export const LINK_TYPE = {
    enum: [
        "finish-to-start",
        "start-to-start",
        "finish-to-finish",
        "start-to-finish",
    ],
} as const;

export const PROGRESS = { type: "number", minimum: 0, maximum: 1 } as const;

/** A task's fields but `id` and `parentId`. */
export const TASK_FIELDS = {
    type: TASK_TYPE,
    start: VALUE,
    end: VALUE,
    progress: PROGRESS,
    expanded: BOOLEAN,
    manual: BOOLEAN,
    kind: STRING,
    data: DATA,
    ...FLAGS,
    baseline: { ...RANGE, description: "requires baselines()" },
} as const;

const TIME = { type: "string", pattern: "^\\d\\d:\\d\\d$" } as const;
const HOURS = arr(obj({ from: TIME, to: TIME }, ["from", "to"]));

export const SETTINGS_FIELDS = {
    timeZone: ID,
    locale: ID,
    firstDayOfWeek: { type: "integer", minimum: 0, maximum: 6 },
    scales: arr(SCALE_ROW),
    cellWidth: { type: "integer", minimum: 1 },
    rowHeight: { type: "integer", minimum: 1 },
    snap: SCALE_ROW,
    range: RANGE,
    readonly: BOOLEAN,
    workingTime: obj(
        {
            weekdays: arr({ type: "integer", minimum: 0, maximum: 6 }),
            hours: HOURS,
            exceptions: arr(
                obj(
                    {
                        date: {
                            type: "string",
                            pattern: "^\\d{4}-\\d\\d-\\d\\d$",
                        },
                        working: BOOLEAN,
                        hours: HOURS,
                    },
                    ["date", "working"],
                ),
            ),
        },
        ["weekdays"],
    ),
} as const;

export const LINK_FIELDS = {
    fromTaskId: ID,
    toTaskId: ID,
    type: LINK_TYPE,
    lag: {
        type: "integer",
        description: "signed minutes; requires scheduling()",
    },
} as const;

/** The result of most task commands. */
export const TASK_RESULT = obj({ taskId: ID }, ["taskId"]);
