// A value a part shows, read from the root's model and engine (React's `useSlice`, Vue's): read
// again on every change that may change it (any change of the root's `version`, or, with a
// `scope`, a commit and the view changes the core's `affects` names for it and its `tasks`) and of
// the signals `read` reads (an input), the last object kept while equal (`sameValue`), so nothing
// that reads it updates.
import { computed, type Signal, untracked } from "@angular/core";
import type { Attributes, PartScope } from "@fragiola/gantt";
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

/**
 * The root's changes that may change a read of `scope` (of `tasks`): a signal that changes only
 * then (every change without a scope). A computed that reads it runs again only when it changed
 * (Angular re-runs a computed only when a signal it read changed value), keeping the inputs it read.
 * It depends on its scope's signal only: a change of another scope (a scroll, for a bar) does not
 * even notify it.
 */
export function ganttChanges(
    context: GanttContext,
    scope?: PartScope,
    tasks?: () => readonly string[],
): Signal<number> {
    if (!scope) return context.version;
    let seen = -1;
    let token = 0;
    const changes = context.changes[scope];
    return computed(() => {
        changes();
        const version = untracked(context.version);
        if (seen < 0 || context.changedSince(seen, scope, tasks?.())) token++;
        seen = version;
        return token;
    });
}

/** `read()` as a signal of the root's changes (of `scope`'s), the last value kept while equal. */
export function ganttValue<S>(
    context: GanttContext,
    read: () => S,
    scope?: PartScope,
    tasks?: () => readonly string[],
): Signal<S> {
    const changes = ganttChanges(context, scope, tasks);
    return computed(
        () => {
            changes();
            return read();
        },
        { equal: sameValue },
    );
}

/** The tasks a `row`, `bar` or `link` read is of, one array while they are the same. */
export function ganttTasks(
    a: () => string,
    b?: () => string,
): () => readonly string[] {
    return computed(() => (b ? [a(), b()] : [a()]), { equal: sameValue });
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
