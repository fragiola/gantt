// The edit rules every command shares (D8): a task looked up by id, and the permission of a task
// for an edit (its own flag, then its `editable`, then `settings.readonly`: the most specific wins).
import type { GanttTask, TaskFlags } from "../document/types";
import type { Draft } from "../model/draft";
import { missing, refuse } from "./define";
import type { CommandResult } from "./types";

/** The task `id`, or the `not_found` failure at `path`. */
export const lookup = (
    d: Draft,
    id: string,
    path = "/taskId",
): GanttTask | CommandResult<never> => d.task(id) ?? missing(id, path);

/** Whether a lookup failed. */
export const failed = (value: object): value is CommandResult<never> =>
    "ok" in value;

/** The refusal of an edit of `task` (by `flag`), or `undefined` when it is allowed. */
export function permit(
    d: Draft,
    task?: GanttTask,
    flag: keyof TaskFlags = "editable",
): CommandResult<never> | undefined {
    const own = task?.[flag] ?? task?.editable;
    return own === false
        ? refuse(task?.[flag] === false ? flag : "editable", task?.id)
        : own === undefined && d.resolved().readonly
          ? refuse("readonly")
          : undefined;
}

/** A task's descendants, depth first, in sibling order. */
export function descendantsOf(d: Draft, id: string): string[] {
    const out: string[] = [];
    const { kids } = d.index();
    const walk = (parent: string) => {
        for (const child of kids.get(parent) ?? []) {
            out.push(child);
            walk(child);
        }
    };
    walk(id);
    return out;
}

/** A copy of `value` with `patch` merged: `null` removes a field, `undefined` keeps it. */
export function merge<V extends object>(value: V, patch: object): V {
    const next = { ...value } as Record<string, unknown>;
    for (const [key, field] of Object.entries(patch)) {
        if (field === null) delete next[key];
        else if (field !== undefined) next[key] = field;
    }
    return next as V;
}
