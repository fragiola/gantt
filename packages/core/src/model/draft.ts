// A command's working copy of the state: reducers read and write through it, and it records what
// changed (the tasks whose dates moved, a structural change, an expand change, the links), so the
// model's derived values update only where needed. Copy-on-write: the tasks array is copied once
// per draft, never per task.
import type { IdSource } from "../document/id-source";
import type { GanttLink, GanttSettings, GanttTask } from "../document/types";
import type { TimeOps } from "../features/define-feature";
import { CALENDAR } from "../state/calendar-time";
import { type ResolvedSettings, resolveSettings } from "../state/settings";
import {
    freeze,
    type GanttState,
    type GanttView,
    indexOf,
    type TaskIndex,
} from "../state/state";

/** A command's working copy of the state. */
export interface Draft {
    readonly base: GanttState;
    readonly ids: IdSource;
    readonly now: () => number;
    tasks: readonly GanttTask[];
    links: readonly GanttLink[];
    settings: GanttSettings;
    view: GanttView;
    /** the features' slices written by this draft */
    readonly slices: Record<string, unknown>;
    /** each task whose dates changed, with its object before the first change */
    readonly moved: Map<string, GanttTask>;
    /** the tasks were added, removed or reordered (the index is rebuilt) */
    structural: boolean;
    /** a task's `expanded` changed */
    expand: boolean;
    /** the links changed */
    linksChanged: boolean;
    index(): TaskIndex;
    task(id: string): GanttTask | undefined;
    link(id: string): GanttLink | undefined;
    slice<V>(name: string): V;
    resolved(): ResolvedSettings;
    /** the time the model counts on these settings (working time's, or the calendar's) */
    time(): TimeOps;
    /** replaces a task by its id, in place */
    put(task: GanttTask): undefined;
    /** replaces the tasks array (an add, a remove, a reorder) */
    setTasks(tasks: GanttTask[]): void;
    /** replaces the links array */
    setLinks(links: readonly GanttLink[]): void;
    /** the new state, or `base` when nothing changed */
    finish(): GanttState;
}

const DATES = ["start", "end"] as const;

/** A draft over `base`, whose index (when known) is `index`. */
export function createDraft(
    base: GanttState,
    baseIndex: TaskIndex | undefined,
    ids: IdSource,
    now: () => number,
    timeOf?: (settings: GanttSettings) => TimeOps,
): Draft {
    let own = false;
    let index = baseIndex;
    let linkIndex: Map<string, number> | undefined;
    const d: Draft = {
        base,
        ids,
        now,
        tasks: base.tasks,
        links: base.links,
        settings: base.settings,
        view: base.view,
        slices: {},
        moved: new Map(),
        structural: false,
        expand: false,
        linksChanged: false,
        index() {
            if (!index) index = indexOf(d.tasks);
            return index;
        },
        task(id) {
            const pos = d.index().pos.get(id);
            return pos === undefined ? undefined : d.tasks[pos];
        },
        link(id) {
            if (!linkIndex || d.linksChanged) {
                linkIndex = new Map(d.links.map((link, i) => [link.id, i]));
            }
            const i = linkIndex.get(id);
            return i === undefined ? undefined : d.links[i];
        },
        slice: <V>(name: string) =>
            (name in d.slices ? d.slices[name] : base[name]) as V,
        resolved: () => resolveSettings(d.settings),
        time: () => timeOf?.(d.settings) ?? CALENDAR,
        put(task) {
            const pos = d.index().pos.get(task.id);
            if (pos === undefined) return;
            const before = d.tasks[pos] as GanttTask;
            if (!own) {
                d.tasks = [...d.tasks];
                own = true;
            }
            (d.tasks as GanttTask[])[pos] = freeze(task);
            if (
                DATES.some((key) => before[key] !== task[key]) ||
                before.type !== task.type
            ) {
                if (!d.moved.has(task.id)) {
                    d.moved.set(
                        task.id,
                        (base.tasks[pos] ?? before) as GanttTask,
                    );
                }
            }
            if (before.expanded !== task.expanded) d.expand = true;
            return undefined;
        },
        setTasks(tasks) {
            d.tasks = tasks.map((task) => freeze(task));
            own = true;
            index = undefined;
            d.structural = true;
        },
        setLinks(links) {
            if (
                links.length !== d.links.length ||
                links.some((l, i) => l !== d.links[i])
            ) {
                d.links = links;
                d.linksChanged = true;
            }
        },
        finish() {
            const slices = Object.keys(d.slices);
            if (
                d.tasks === base.tasks &&
                d.links === base.links &&
                d.settings === base.settings &&
                d.view === base.view &&
                slices.every((name) => d.slices[name] === base[name])
            ) {
                return base;
            }
            return freeze({
                ...base,
                ...d.slices,
                tasks: freeze(d.tasks),
                links: freeze(d.links),
                settings: d.settings,
                view: d.view,
            });
        },
    };
    return d;
}
