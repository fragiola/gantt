// The model's state (D3, D6): the document's tasks, links and settings, the view's own range, and
// each installed feature's slice under its name. Plain, frozen, JSON-shaped; a change shares every
// untouched object.
import type {
    AnyTypes,
    GanttLink,
    GanttRange,
    GanttSettings,
    GanttTask,
    GanttTypes,
} from "../document/types";

/** The view's own state (D6): a range set by `view.set-range`, over the settings'. */
export interface GanttView {
    readonly range?: GanttRange;
}

/** The model's state. */
export interface GanttState<T extends GanttTypes = AnyTypes> {
    readonly tasks: readonly GanttTask<T>[];
    readonly links: readonly GanttLink[];
    readonly settings: GanttSettings;
    readonly view: GanttView;
    /** the installed features' slices, by feature name */
    readonly [feature: string]: unknown;
}

/** Where each task is: its position in `tasks`, and every parent's children in array order. */
export interface TaskIndex {
    readonly pos: ReadonlyMap<string, number>;
    /** children ids by parent id; `""` is the root */
    readonly kids: ReadonlyMap<string, readonly string[]>;
}

/** Builds the index of a tasks array: O(n), once per structural change. */
export function indexOf(tasks: readonly GanttTask[]): TaskIndex {
    const pos = new Map<string, number>();
    const kids = new Map<string, string[]>([["", []]]);
    tasks.forEach((task, i) => {
        pos.set(task.id, i);
        const parent = task.parentId ?? "";
        const list = kids.get(parent);
        if (list) list.push(task.id);
        else kids.set(parent, [task.id]);
    });
    return { pos, kids };
}

/** A shallow freeze that keeps the type. */
export const freeze = <V extends object>(value: V): V => Object.freeze(value);
