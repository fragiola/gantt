// The model's `get` and `is` keys (D7, D10, D24, D25), over the derived values of the committed
// state, and the installed features' keys. A new read is a new key, never a new method.

import { attributes } from "../attributes/attributes";
import type { CommandDefinition } from "../commands/define";
import { formatDay, formatValue, parseValue } from "../dates/values";
import { toWallClock } from "../dates/zone";
import type { GanttDocument, GanttLink, GanttTask } from "../document/types";
import type { Attributes, TimeOps } from "../features/define-feature";
import type { Composed } from "../features/registry";
import { scaleCells } from "../scale/cells";
import { CALENDAR } from "./calendar-time";
import type { Derived } from "./derived";
import type { GanttState } from "./state";

/** What features and attribute contributions read: the derived values and the keys. */
export interface Queries {
    readonly composed: Composed;
    derived(): Derived;
    state(): GanttState;
    time(): TimeOps;
    today(): string;
    now(): number;
    /** a document value on the axis of the display zone (`NaN` when invalid) */
    parse(text: string): number;
    task(id: string): GanttTask | undefined;
    link(id: string): GanttLink | undefined;
    get(key: string, payload?: unknown): unknown;
    is(key: string, payload?: unknown): boolean;
}

type Payload = Record<string, unknown> & {
    id: string;
    taskId: string;
    linkId: string;
};

/** The keys over a model's current derived values (`derived` reads them at each call). */
export function createQueries(
    composed: Composed,
    derived: () => Derived,
    now: () => number,
    commands: readonly CommandDefinition[],
): Queries {
    const linkAt = new WeakMap<readonly GanttLink[], Map<string, GanttLink>>();
    const touching = new WeakMap<
        readonly GanttLink[],
        Map<string, GanttLink[]>
    >();
    const q: Queries = {
        composed,
        derived,
        state: () => derived().state,
        time: () => composed.time?.(derived().state.settings) ?? CALENDAR,
        today: () => formatDay(toWallClock(now(), derived().zone)),
        now,
        parse: (text) => parseValue(text, derived().zone) ?? Number.NaN,
        task(id) {
            const dv = derived();
            const pos = dv.index().pos.get(id);
            return pos === undefined ? undefined : dv.state.tasks[pos];
        },
        link(id) {
            const links = derived().state.links;
            let map = linkAt.get(links);
            if (!map) {
                map = new Map(links.map((link) => [link.id, link]));
                linkAt.set(links, map);
            }
            return map.get(id);
        },
        get(key, payload) {
            const p = (payload ?? {}) as Payload;
            const dv = derived();
            const state = dv.state;
            switch (key) {
                case "task-by":
                    return q.task(p.id);
                case "link-by":
                    return q.link(p.id);
                case "children-by":
                    return (
                        dv
                            .index()
                            .kids.get((p.taskId as string | undefined) ?? "") ??
                        []
                    );
                case "rows":
                    return dv.rows();
                case "row-index-by":
                    return dv.rowIndex(p.taskId);
                case "settings":
                    return dv.settings();
                case "scales":
                    return dv.settings().scales;
                case "cell-width":
                    return dv.settings().cellWidth;
                case "row-height":
                    return dv.settings().rowHeight;
                case "range": {
                    const r = dv.range();
                    return {
                        start: formatValue(r.start, dv.zone, true),
                        end: formatValue(r.end, dv.zone, true),
                    };
                }
                case "axis":
                    return dv.axis();
                case "task-span-by": {
                    const task = q.task(p.taskId);
                    return task && dv.span(task);
                }
                case "task-duration-by": {
                    const task = q.task(p.taskId);
                    const span = task && dv.span(task);
                    return span && q.time().duration(span.start, span.end);
                }
                case "bar-by":
                    return dv.bar(p.taskId);
                case "link-path-by": {
                    const link = q.link(p.linkId);
                    return link && dv.path(link);
                }
                case "task-links-by": {
                    let map = touching.get(state.links);
                    if (!map) {
                        map = new Map();
                        for (const link of state.links) {
                            for (const id of [link.fromTaskId, link.toTaskId]) {
                                map.set(id, [...(map.get(id) ?? []), link]);
                            }
                        }
                        touching.set(state.links, map);
                    }
                    return map.get(p.taskId) ?? [];
                }
                case "links-in-rows":
                    return dv.linksIn(p.from as number, p.to as number);
                case "scale-cells": {
                    const s = dv.settings();
                    return scaleCells(
                        s.scales,
                        dv.axis(),
                        p.from as number,
                        p.to as number,
                        s.locale,
                        s.firstDayOfWeek,
                    );
                }
                case "today":
                    return q.today();
                case "gantt-json": {
                    const json: GanttDocument = {
                        version: 1,
                        tasks: state.tasks,
                        links: state.links,
                        ...(Object.keys(state.settings).length
                            ? { settings: state.settings }
                            : {}),
                    };
                    return JSON.parse(JSON.stringify(json));
                }
                case "commands":
                    return [...commands, ...composed.commands.values()].map(
                        ({
                            name,
                            description,
                            payloadSchema,
                            resultSchema,
                        }) => ({
                            name,
                            description,
                            payloadSchema,
                            resultSchema,
                        }),
                    );
                case "row-attributes-by":
                case "bar-attributes-by":
                case "link-attributes-by":
                case "cell-attributes-by":
                case "root-attributes":
                    return attributes(q, key, p) as Attributes | undefined;
            }
            const fn = composed.get.get(key);
            return fn?.(state, p as never, q);
        },
        is(key, payload) {
            const p = (payload ?? {}) as Payload;
            switch (key) {
                case "task-expanded": {
                    const task = q.task(p.taskId);
                    return task?.type === "summary" && task.expanded !== false;
                }
                case "task-visible":
                    return derived().rowIndex(p.taskId) >= 0;
                case "readonly":
                    return derived().settings().readonly;
            }
            return (
                composed.is.get(key)?.(derived().state, p as never, q) === true
            );
        },
    };
    return q;
}
