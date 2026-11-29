// The TypeScript type a schema of the subset describes: the type tests read each command's
// hand-written schema back as a type, so a schema and its payload type cannot drift. Shaped like
// Calendar's (fragiola/calendar, packages/core/src/schema/from-schema.ts, itself from Tree), same
// author and licence; arrays are readonly here, as the core's types are.

/** The type `S` describes. */
export type FromSchema<S> = S extends { readonly const: infer C }
    ? C
    : S extends { readonly enum: readonly (infer E)[] }
      ? E
      : S extends { readonly anyOf: readonly (infer A)[] }
        ? FromSchema<A>
        : S extends { readonly type: "object" }
          ? ObjectFromSchema<S>
          : S extends { readonly type: "array"; readonly items: infer I }
            ? readonly FromSchema<I>[]
            : S extends { readonly type: "string" }
              ? string
              : S extends { readonly type: "number" | "integer" }
                ? number
                : S extends { readonly type: "boolean" }
                  ? boolean
                  : S extends { readonly type: "null" }
                    ? null
                    : unknown;

type RequiredKeys<S> = S extends {
    readonly required: infer R extends readonly string[];
}
    ? R[number]
    : never;

type Simplify<T> = { [K in keyof T]: T[K] } & {};

type ObjectFromSchema<S> = S extends {
    readonly additionalProperties: infer A extends object;
}
    ? S extends { readonly properties: object }
        ? PropertiesFromSchema<S>
        : Record<string, FromSchema<A>>
    : PropertiesFromSchema<S>;

type PropertiesFromSchema<S> = S extends { readonly properties: infer P }
    ? Simplify<
          {
              -readonly [K in keyof P as K extends RequiredKeys<S>
                  ? K
                  : never]: FromSchema<P[K]>;
          } & {
              -readonly [K in keyof P as K extends RequiredKeys<S>
                  ? never
                  : K]?: FromSchema<P[K]>;
          }
      >
    : Record<string, unknown>;
