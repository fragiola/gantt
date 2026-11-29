// The subset of JSON Schema (2020-12) the document and the commands use, and the validator checks.

/** A JSON Schema of the subset the core writes and checks; other keywords are ignored. */
export interface JsonSchema {
    readonly type?:
        | "object"
        | "array"
        | "string"
        | "number"
        | "integer"
        | "boolean"
        | "null";
    readonly description?: string;
    readonly properties?: { readonly [name: string]: JsonSchema };
    readonly required?: readonly string[];
    /** `false` forbids other keys; a schema validates every other key's value (a map) */
    readonly additionalProperties?: boolean | JsonSchema;
    readonly items?: JsonSchema;
    readonly enum?: readonly (string | number | boolean | null)[];
    readonly const?: string | number | boolean | null;
    readonly anyOf?: readonly JsonSchema[];
    readonly minimum?: number;
    readonly maximum?: number;
    readonly minLength?: number;
    /** an ECMAScript regular expression the whole string must match (anchored) */
    readonly pattern?: string;
}

/** A problem of a value, at its JSON pointer (RFC 6901). */
export interface ValidationIssue {
    readonly path: string;
    readonly message: string;
}
