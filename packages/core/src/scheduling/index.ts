// @fragiola/gantt/scheduling: `scheduling()` (D19). Tasks as soon as possible over their links:
// for each link type, the successor's start or end is at least the predecessor's start or end plus
// the link's `lag` (signed minutes; working minutes with `workingTime()`). After every command, a
// state rule reschedules only the successors of what the command changed, in topological order
// (Kahn's algorithm on that closure), in the same step: one command, one event. `manual` tasks are
// never moved; `"push"` (the default) only moves later, `"strict"` also pulls a task back to its
// earliest. `project.schedule` (and `scheduleOnLoad`) schedules every task.
import { defineCommand, ok } from "../commands/define";
import { formatValue, isDay } from "../dates/values";
import type { GanttLink, GanttTask } from "../document/types";
import {
    defineFeature,
    type GanttFeature,
    type TimeOps,
} from "../features/define-feature";
import type { Draft } from "../model/draft";
import { IDS, obj } from "../schema/fragments";
import { spanOf } from "../state/times";

/** Options of {@link scheduling}. */
export interface SchedulingOptions {
    /** `"push"` moves a task only later (default), `"strict"` also back to its earliest date */
    readonly mode?: "push" | "strict";
    /** schedules every task when the model loads */
    readonly scheduleOnLoad?: boolean;
}

/** The tasks a pass visited (the work-count tests read it). */
export const scheduleWork = { visits: 0 };

const MODE = { enum: ["push", "strict"] } as const;

/** The links into and out of each task, per links array. */
const graphs = new WeakMap<
    readonly GanttLink[],
    [Map<string, GanttLink[]>, Map<string, GanttLink[]>]
>();
function graphOf(links: readonly GanttLink[]) {
    let graph = graphs.get(links);
    if (!graph) {
        const into = new Map<string, GanttLink[]>();
        const out = new Map<string, GanttLink[]>();
        for (const link of links) {
            for (const [map, key] of [
                [into, link.toTaskId],
                [out, link.fromTaskId],
            ] as const) {
                const list = map.get(key);
                if (list) list.push(link);
                else map.set(key, [link]);
            }
        }
        graph = [into, out];
        graphs.set(links, graph);
    }
    return graph;
}

/**
 * Schedules the tasks of `seeds` and everything after them, in topological order. Returns the ids
 * of the tasks it moved.
 */
export function schedule(
    d: Draft,
    time: TimeOps,
    mode: "push" | "strict",
    seeds: Iterable<string> | undefined,
): string[] {
    const [into, out] = graphOf(d.links);
    const zone = d.resolved().timeZone;
    // the closure: every task after a seed (all the tasks with no seeds)
    const closure = new Set<string>();
    const stack = seeds ? [...seeds] : d.tasks.map((task) => task.id);
    for (let id = stack.pop(); id !== undefined; id = stack.pop()) {
        if (closure.has(id)) continue;
        closure.add(id);
        for (const link of out.get(id) ?? []) stack.push(link.toTaskId);
    }
    const indegree = new Map<string, number>();
    for (const id of closure) {
        indegree.set(
            id,
            (into.get(id) ?? []).filter((link) => closure.has(link.fromTaskId))
                .length,
        );
    }
    const ready = [...closure].filter((id) => indegree.get(id) === 0);
    const moved: string[] = [];
    for (let id = ready.pop(); id !== undefined; id = ready.pop()) {
        scheduleWork.visits++;
        const task = d.task(id) as GanttTask;
        const span = task.type !== "summary" && spanOf(task, zone);
        const links = into.get(id);
        if (span && links && !task.manual) {
            const length = time.duration(span.start, span.end);
            let earliest = Number.NEGATIVE_INFINITY;
            for (const link of links) {
                const p = spanOf(d.task(link.fromTaskId) as GanttTask, zone);
                if (!p) continue;
                const from = link.type.startsWith("finish") ? p.end : p.start;
                const at = time.add(from, link.lag ?? 0);
                // a constraint on the successor's end gives its start back by its duration
                earliest = Math.max(
                    earliest,
                    link.type.endsWith("finish") ? time.add(at, -length) : at,
                );
            }
            const start =
                earliest === Number.NEGATIVE_INFINITY
                    ? span.start
                    : time.startAt(earliest);
            if (
                start > span.start ||
                (mode === "strict" && start < span.start)
            ) {
                d.put({
                    ...task,
                    start: formatValue(start, zone, isDay(task.start ?? "")),
                    ...(task.type === "milestone"
                        ? {}
                        : {
                              end: formatValue(
                                  time.moveEnd(span.start, span.end, start),
                                  zone,
                                  isDay(task.end ?? ""),
                              ),
                          }),
                });
                moved.push(id);
            }
        }
        for (const link of out.get(id) ?? []) {
            const n = (indegree.get(link.toTaskId) ?? 1) - 1;
            indegree.set(link.toTaskId, n);
            if (n === 0) ready.push(link.toTaskId);
        }
    }
    return moved;
}

/** The scheduling feature. */
export function scheduling(
    options: SchedulingOptions = {},
): GanttFeature<"scheduling"> {
    const mode = options.mode ?? "push";
    return defineFeature({
        name: "scheduling",
        commands: [
            defineCommand({
                name: "project.schedule",
                description:
                    "Schedules every task as soon as its links allow (push: only later; strict: also back to its earliest). Returns the tasks moved.",
                payloadSchema: obj({ mode: MODE }),
                resultSchema: obj({ taskIds: IDS }, ["taskIds"]),
                reduce: (p: { readonly mode?: "push" | "strict" }, { d }) =>
                    ok({
                        taskIds: schedule(
                            d,
                            d.time(),
                            p.mode ?? mode,
                            undefined,
                        ),
                    }),
            }),
        ],
        rule(d, _, load) {
            const time = d.time();
            if (load) {
                if (options.scheduleOnLoad) schedule(d, time, mode, undefined);
                return undefined;
            }
            // the tasks whose dates moved, and the successors of links added or changed
            const seeds = new Set(d.moved.keys());
            if (d.linksChanged) {
                const old = new Set(d.base.links);
                for (const link of d.links) {
                    if (!old.delete(link)) seeds.add(link.toTaskId);
                }
                // a removed link frees its successor: strict mode pulls it back
                for (const link of old) seeds.add(link.toTaskId);
            }
            if (seeds.size > 0) schedule(d, time, mode, seeds);
            return undefined;
        },
    });
}
