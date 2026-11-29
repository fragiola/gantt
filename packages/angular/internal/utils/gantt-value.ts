// A value a part shows, read from the root's model and engine (React's `useSlice`, Vue's): read
// again on every change of either (the root's `version`) and of the signals `read` reads (an
// input), the last object kept while equal (`sameValue`), so nothing that reads it updates.
import { computed, type Signal } from "@angular/core";
import type { Attributes } from "@fragiola/gantt";
import type { GanttContext } from "./context";

/** Two values are the same: `Object.is`, or arrays and records whose entries are. */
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

/** `read()` as a signal of the root's changes, the last value kept while equal. */
export function ganttValue<S>(context: GanttContext, read: () => S): Signal<S> {
    return computed(
        () => {
            context.version();
            return read();
        },
        { equal: sameValue },
    );
}

/** The boolean `data-*` of a record as state (`data-non-working` → `nonWorking: true`). */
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

/** A length in pixels, as the structural style writes it. */
export const px = (value: number): string => `${value}px`;
