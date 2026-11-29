// What the model derives from its committed state (D9, D10, D11), kept between commits and
// updated only where a commit changed something: the task index, the summaries' spans (the
// roll-up, incremental), the visible rows, the range and the axis, the bars and the link paths
// (memoised on identity), and the links' row index (built lazily, rebuilt on structural change).
import { DAY } from "../dates/plain-date";
import { nextOf, startOf } from "../dates/units";
import { parseValue } from "../dates/values";
import { toWallClock } from "../dates/zone";
import type { GanttLink, GanttTask, TaskType } from "../document/types";
import { type LinkPath, routeOf } from "../layout/link-path";
import type { Draft } from "../model/draft";
import { type Axis, axisOf, xOf } from "../scale/axis";
import type { ScaleRow } from "../scale/cells";
import { type ResolvedSettings, resolveSettings } from "./settings";
import { freeze, type GanttState, indexOf, type TaskIndex } from "./state";
import { type Span, spanOf } from "./times";

/** A visible row: one task of the flattened tree (its ancestors expanded). */
export interface Row {
    readonly taskId: string;
    /** 1 at the root */
    readonly level: number;
    /** its position from the root (`/0/2`), whatever is collapsed */
    readonly path: string;
    /** its place among its siblings, 1-based, and their count */
    readonly posinset: number;
    readonly setsize: number;
    /** a summary with children */
    readonly expandable: boolean;
}

/** A task's bar in its row, in logical pixels (D10, D13). */
export interface Bar {
    readonly taskId: string;
    readonly inlineStart: number;
    /** 0 for a milestone */
    readonly width: number;
    readonly row: number;
    readonly kind: TaskType;
}

/** The deterministic work counters the work-count tests read. */
export const work = { spans: 0, links: 0 };

/** A layout's inputs that a feature may set (zoom). */
export type LayoutOf = (
    state: GanttState,
) =>
    | { readonly scales: readonly ScaleRow[]; readonly cellWidth: number }
    | undefined;

/** The derived values of one committed state. */
export interface Derived {
    readonly state: GanttState;
    readonly zone: string;
    index(): TaskIndex;
    settings(): ResolvedSettings;
    /** a summary's derived span (`""`: the whole project) */
    summary(id: string): Span | undefined;
    /** a task's span: its own, or a summary's derived one */
    span(task: GanttTask): Span | undefined;
    rows(): readonly Row[];
    rowIndex(taskId: string): number;
    range(): Span;
    axis(): Axis;
    bar(taskId: string): Bar | undefined;
    path(link: GanttLink): LinkPath | undefined;
    /** the ids of the links whose rows meet `[from, to]` (the interval index's candidates) */
    linksIn(from: number, to: number): string[];
}

const BUCKET = 32;

/** The day of an instant in a zone (an empty project's range follows it). */
const q0 = (now: number, zone: string) =>
    Math.floor(toWallClock(now, zone) / DAY);

type Entry = [GanttLink, number, number];

/** What one derived state keeps, and hands on to the next commit's where it stays valid. */
interface Caches {
    index?: TaskIndex;
    spans?: Map<string, Span | undefined>;
    rows?: readonly Row[];
    rowAt?: Map<string, number>;
    range?: { key: string; span: Span };
    axis?: { key: string; axis: Axis };
    bars: WeakMap<object, { axis: Axis; row: number; zone: string; bar: Bar }>;
    paths: Map<string, { link: GanttLink; a: Bar; b: Bar; path: LinkPath }>;
    buckets?: {
        rows: readonly Row[];
        links: readonly GanttLink[];
        at: Map<number, Entry[]>;
        long: Entry[];
    };
}

const caches = new WeakMap<Derived, Caches>();

/**
 * The derived values of `state`. After a commit, `prev` and its `draft` say what carries over:
 * the index (unless the tasks were added, removed or reordered), the roll-up (updated for the tasks
 * whose dates moved, only through their ancestors), the rows (unless the structure or an
 * expand changed; unchanged rows keep their objects), and every identity memo.
 */
export function derive(
    state: GanttState,
    now: () => number,
    layout?: LayoutOf,
    prev?: Derived,
    draft?: Draft,
): Derived {
    const zone = resolveSettings(state.settings).timeZone;
    const old = prev && caches.get(prev);
    const c: Caches = {
        bars: old?.bars ?? new WeakMap(),
        paths: old?.paths ?? new Map(),
        ...(old?.range ? { range: old.range } : {}),
        ...(old?.axis ? { axis: old.axis } : {}),
        ...(old?.buckets ? { buckets: old.buckets } : {}),
    };
    const structural = !draft || draft.structural;
    if (old && draft) {
        c.index = structural ? draft.index() : old.index;
        if (!structural && !draft.expand && old.rows) {
            c.rows = old.rows;
            c.rowAt = old.rowAt;
        }
    }
    const taskOf = (id: string) => {
        const pos = dv.index().pos.get(id);
        return pos === undefined ? undefined : state.tasks[pos];
    };
    const own = (id: string): Span | undefined => {
        const task = taskOf(id);
        work.spans++;
        return task && dv.span(task);
    };
    /** The span of a parent's children, read again. */
    const rescan = (parent: string): Span | undefined => {
        let lo = Number.POSITIVE_INFINITY;
        let hi = Number.NEGATIVE_INFINITY;
        for (const child of dv.index().kids.get(parent) ?? []) {
            const span = own(child);
            if (span) {
                lo = Math.min(lo, span.start);
                hi = Math.max(hi, span.end);
            }
        }
        return lo === Number.POSITIVE_INFINITY
            ? undefined
            : { start: lo, end: hi };
    };
    const allSpans = () => {
        const spans = new Map<string, Span | undefined>();
        c.spans = spans;
        const visit = (parent: string) => {
            for (const child of dv.index().kids.get(parent) ?? []) {
                if (taskOf(child)?.type === "summary") visit(child);
            }
            spans.set(parent, rescan(parent));
        };
        visit("");
        return spans;
    };
    let settled: ResolvedSettings | undefined;
    const dv: Derived = {
        state,
        zone,
        index: () => (c.index ??= indexOf(state.tasks)),
        // the state is this derived's own: its settings are read once
        settings() {
            if (!settled) {
                const base = resolveSettings(state.settings);
                const set = layout?.(state);
                settled = set ? { ...base, ...set } : base;
            }
            return settled;
        },
        summary: (id) => (c.spans ?? allSpans()).get(id),
        span: (task) =>
            task.type === "summary" ? dv.summary(task.id) : spanOf(task, zone),
        rows() {
            if (!c.rows) {
                const list: Row[] = [];
                const kept = new Map<string, Row>();
                for (const row of old?.rows ?? []) kept.set(row.taskId, row);
                const { kids } = dv.index();
                const walk = (parent: string, level: number, path: string) => {
                    const children = kids.get(parent) ?? [];
                    children.forEach((id, i) => {
                        const task = taskOf(id) as GanttTask;
                        const at = `${path}/${i}`;
                        const expandable =
                            task.type === "summary" && !!kids.get(id)?.length;
                        const row = kept.get(id);
                        list.push(
                            row &&
                                row.level === level &&
                                row.path === at &&
                                row.posinset === i + 1 &&
                                row.setsize === children.length &&
                                row.expandable === expandable
                                ? row
                                : freeze({
                                      taskId: id,
                                      level,
                                      path: at,
                                      posinset: i + 1,
                                      setsize: children.length,
                                      expandable,
                                  }),
                        );
                        if (expandable && task.expanded !== false) {
                            walk(id, level + 1, at);
                        }
                    });
                };
                walk("", 1, "");
                c.rows = freeze(list);
                c.rowAt = new Map(list.map((row, i) => [row.taskId, i]));
            }
            return c.rows;
        },
        rowIndex(taskId) {
            dv.rows();
            return c.rowAt?.get(taskId) ?? -1;
        },
        range() {
            const s = dv.settings();
            const given = state.view.range ?? s.range;
            const top = s.scales[0] as ScaleRow;
            const all = dv.summary("");
            const key = given
                ? `${given.start}|${given.end}|${zone}`
                : `${all?.start ?? q0(now(), zone)}|${all?.end}|${top.unit}|${top.step}|${s.firstDayOfWeek}`;
            if (c.range?.key !== key) {
                let span: Span;
                if (given) {
                    span = {
                        start: parseValue(given.start, zone) ?? 0,
                        end: parseValue(given.end, zone) ?? 0,
                    };
                } else {
                    // the tasks' span, one unit of the top scale more on each side
                    const today =
                        Math.floor(toWallClock(now(), zone) / DAY) * DAY;
                    const unit = top.unit;
                    const first = startOf(
                        all?.start ?? today,
                        unit,
                        top.step,
                        s.firstDayOfWeek,
                    );
                    const last = startOf(
                        (all?.end ?? today) - 1,
                        unit,
                        top.step,
                        s.firstDayOfWeek,
                    );
                    span = {
                        start: startOf(
                            first - 1,
                            unit,
                            top.step,
                            s.firstDayOfWeek,
                        ),
                        end: nextOf(
                            nextOf(last, unit, top.step),
                            unit,
                            top.step,
                        ),
                    };
                }
                c.range = { key, span };
            }
            return c.range.span;
        },
        axis() {
            const s = dv.settings();
            const r = dv.range();
            const lowest = s.scales[s.scales.length - 1] as ScaleRow;
            const key = `${r.start}|${r.end}|${lowest.unit}|${lowest.step}|${s.cellWidth}`;
            if (c.axis?.key !== key) {
                c.axis = {
                    key,
                    axis: freeze(axisOf(r.start, r.end, lowest, s.cellWidth)),
                };
            }
            return c.axis.axis;
        },
        bar(taskId) {
            const row = dv.rowIndex(taskId);
            const task = taskOf(taskId);
            const span = task && row >= 0 ? dv.span(task) : undefined;
            if (!task || !span) return undefined;
            const a = dv.axis();
            const key = task.type === "summary" ? span : task;
            const memo = c.bars.get(key);
            if (
                memo &&
                memo.axis === a &&
                memo.row === row &&
                memo.zone === zone
            )
                return memo.bar;
            const inlineStart = xOf(a, span.start);
            const bar = freeze({
                taskId,
                inlineStart,
                width: xOf(a, span.end) - inlineStart,
                row,
                kind: task.type,
            });
            c.bars.set(key, { axis: a, row, zone, bar });
            return bar;
        },
        path(link) {
            const a = dv.bar(link.fromTaskId);
            const b = dv.bar(link.toTaskId);
            if (!a || !b) return undefined;
            const memo = c.paths.get(link.id);
            if (memo && memo.link === link && memo.a === a && memo.b === b) {
                return memo.path;
            }
            const path = freeze({
                linkId: link.id,
                points: freeze(
                    routeOf(link.type, a, b, dv.settings().rowHeight),
                ),
            });
            c.paths.set(link.id, { link, a, b, path });
            return path;
        },
        linksIn(from, to) {
            const list = dv.rows();
            let b = c.buckets;
            if (!b || b.rows !== list || b.links !== state.links) {
                const at = new Map<number, Entry[]>();
                const long: Entry[] = [];
                for (const link of state.links) {
                    const ra = dv.rowIndex(link.fromTaskId);
                    const rb = dv.rowIndex(link.toTaskId);
                    if (ra < 0 || rb < 0) continue;
                    const entry: Entry = [
                        link,
                        Math.min(ra, rb),
                        Math.max(ra, rb),
                    ];
                    if (entry[2] - entry[1] > BUCKET) long.push(entry);
                    else {
                        const key = Math.floor(entry[1] / BUCKET);
                        const bucket = at.get(key);
                        if (bucket) bucket.push(entry);
                        else at.set(key, [entry]);
                    }
                }
                b = { rows: list, links: state.links, at, long };
                c.buckets = b;
            }
            const out: string[] = [];
            const take = (entries: Entry[] | undefined) => {
                for (const [link, lo, hi] of entries ?? []) {
                    work.links++;
                    if (lo <= to && hi >= from) out.push(link.id);
                }
            };
            const last = Math.floor(to / BUCKET);
            for (let key = Math.floor(from / BUCKET) - 1; key <= last; key++) {
                take(b.at.get(key));
            }
            take(b.long);
            return out;
        },
    };
    caches.set(dv, c);
    // the roll-up carries over when the structure and the zone stayed: each task whose dates
    // moved updates its ancestors only (O(1) per ancestor that it extends, a rescan of a parent's
    // children when it leaves that parent's extreme)
    if (old?.spans && draft && !structural && prev?.zone === zone) {
        const spans = old.spans;
        c.spans = spans;
        for (const [id, before] of draft.moved) {
            const task = taskOf(id);
            if (!task) continue;
            let was =
                before.type === "summary"
                    ? undefined
                    : spanOf(before, prev.zone);
            let now = task.type === "summary" ? undefined : spanOf(task, zone);
            for (let p = task.parentId ?? ""; ; p = taskOf(p)?.parentId ?? "") {
                const cur = spans.get(p);
                work.spans++;
                let next: Span | undefined;
                if (
                    cur &&
                    was &&
                    ((was.start === cur.start &&
                        !(now && now.start <= cur.start)) ||
                        (was.end === cur.end && !(now && now.end >= cur.end)))
                ) {
                    next = rescan(p);
                } else if (!now) next = cur;
                else if (!cur) next = now;
                else {
                    next =
                        now.start < cur.start || now.end > cur.end
                            ? {
                                  start: Math.min(cur.start, now.start),
                                  end: Math.max(cur.end, now.end),
                              }
                            : cur;
                }
                if (
                    next === cur ||
                    (next &&
                        cur &&
                        next.start === cur.start &&
                        next.end === cur.end)
                ) {
                    break;
                }
                spans.set(p, next);
                was = cur;
                now = next;
                if (p === "") break;
            }
        }
    }
    return dv;
}
