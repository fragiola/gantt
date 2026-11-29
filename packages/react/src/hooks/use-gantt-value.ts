import type {
    Attributes,
    GanttEngine,
    GanttFeatures,
    GanttModel,
    GanttTypes,
} from "@fragiola/gantt";
import * as React from "react";
import { GanttContext, type GanttContextValue, useRequired } from "../context";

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
 * @internal a slice read from a root's model and engine: read again after every change of the
 * store and every render (`read` may close over props), the last value kept while equal
 * (`sameValue`), so the part re-renders only when its slice changed
 */
export function useSlice<S>(context: GanttContextValue, read: () => S): S {
    const { store } = context;
    const cache = React.useRef<[number, () => S, S]>(undefined);
    const snapshot = (): S => {
        const version = store.version();
        const last = cache.current;
        if (last && last[0] === version && last[1] === read) return last[2];
        const value = read();
        const kept = last && sameValue(last[2], value) ? last[2] : value;
        cache.current = [version, read, kept];
        return kept;
    };
    return React.useSyncExternalStore(store.subscribe, snapshot, snapshot);
}

/**
 * A value read from the nearest `Gantt.Root`'s model and engine, kept while equal (arrays and
 * records compared entry by entry): the component re-renders only when it changes. Read only
 * what you show.
 *
 * ```tsx
 * const level = useGanttValue((model) => model.get("zoom-level").level);
 * ```
 */
export function useGanttValue<
    S,
    T extends GanttTypes = GanttTypes,
    F extends GanttFeatures = GanttFeatures,
>(read: (model: GanttModel<T, F>, engine: GanttEngine<T, F>) => S): S {
    const context = useRequired(GanttContext, "useGanttValue", "Root");
    return useSlice(context, () =>
        read(
            context.model as unknown as GanttModel<T, F>,
            context.engine as unknown as GanttEngine<T, F>,
        ),
    );
}

/** @internal a part's attribute record as React props (`tabindex` is `tabIndex`) */
export function reactAttributes(
    attributes: Attributes | undefined,
): Record<string, string | number> {
    const props: Record<string, string | number> = {};
    for (const key in attributes) {
        props[key === "tabindex" ? "tabIndex" : key] = attributes[
            key
        ] as string;
    }
    return props;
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
