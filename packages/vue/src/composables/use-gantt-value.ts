import type {
    Attributes,
    GanttEngine,
    GanttFeatures,
    GanttModel,
    GanttTypes,
    PartScope,
} from "@fragiola/gantt";
import { type ComputedRef, computed } from "vue";
import { type GanttContextValue, useGanttContext } from "../context";

/** @internal two values are the same: `Object.is`, or arrays and records whose entries are */
export function sameValue(a: unknown, b: unknown): boolean {
    if (Object.is(a, b)) return true;
    if (!a || !b || typeof a !== "object" || typeof b !== "object")
        return false;
    const keys = Object.keys(a);
    return (
        Array.isArray(a) === Array.isArray(b) &&
        keys.length === Object.keys(b).length &&
        keys.every((k) =>
            Object.is(
                (a as Record<string, unknown>)[k],
                (b as Record<string, unknown>)[k],
            ),
        )
    );
}

/**
 * @internal a slice read from a root's model and engine, as a computed: read again after every
 * change that may change it (any change of the root's `version`, or, with a `scope`, a commit and
 * the view changes the core's `affects` names for it and its `tasks`) and of any reactive value
 * `read` uses (a prop), the last value kept while equal (`sameValue`), so a render that reads it
 * re-runs only when the slice changed (packages/react's `useSlice`). With a scope, a gate computed
 * follows `version` and changes only when a change affects the slice: the slice's computed, which
 * keeps the reactive values `read` used, runs only then (Vue re-runs a computed only when a
 * computed it reads changed value).
 */
export function useSlice<S>(
    context: GanttContextValue,
    read: () => S,
    scope?: PartScope,
    tasks?: () => readonly string[],
): ComputedRef<S> {
    let has = false;
    let seen = -1;
    let token = 0;
    const gate = scope
        ? computed(() => {
              const version = context.version.value;
              if (seen < 0 || context.changedSince(seen, scope, tasks?.()))
                  token++;
              seen = version;
              return token;
          })
        : context.version;
    return computed((previous?: S) => {
        gate.value;
        const value = read();
        if (has && sameValue(previous, value)) return previous as S;
        has = true;
        return value;
    });
}

/** @internal the tasks a `row`, `bar` or `link` read is of, one array while they are the same */
export function useTasks(
    a: () => string,
    b?: () => string,
): () => readonly string[] {
    const ids = computed(() => (b ? [a(), b()] : [a()]));
    return () => ids.value;
}

/**
 * A value read from the enclosing `Gantt.Root`'s model and engine, as a computed kept while equal
 * (arrays and records compared entry by entry): a render that reads it re-runs only when it
 * changes. Read only what you show. Call it in `setup`.
 *
 * ```ts
 * const level = useGanttValue((model) => model.get("zoom-level").level);
 * ```
 */
export function useGanttValue<
    S,
    T extends GanttTypes = GanttTypes,
    F extends GanttFeatures = GanttFeatures,
>(
    read: (model: GanttModel<T, F>, engine: GanttEngine<T, F>) => S,
): ComputedRef<S> {
    const context = useGanttContext("useGanttValue");
    return useSlice(context, () =>
        read(
            context.model as unknown as GanttModel<T, F>,
            context.engine as unknown as GanttEngine<T, F>,
        ),
    );
}

/** @internal the boolean `data-*` of a record as state (`data-non-working` → `nonWorking: true`) */
export function flagsOf(
    attributes: Attributes | undefined,
): Record<string, boolean> {
    const state: Record<string, boolean> = {};
    for (const key in attributes) {
        if (key.startsWith("data-") && attributes[key] === "") {
            state[
                key
                    .slice(5)
                    .replace(/-(\w)/g, (_, c: string) => c.toUpperCase())
            ] = true;
        }
    }
    return state;
}
