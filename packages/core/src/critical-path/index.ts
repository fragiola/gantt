// @fragiola/gantt/critical-path: `criticalPath()` (D20), on top of `scheduling()`. A backward pass
// over every link (O(T + L)) gives each task its latest finish without delaying the project's end;
// its slack is the time between its finish and that latest finish (working minutes with
// `workingTime()`), and a task with none is critical, as is a link between critical tasks that
// drives its successor. Computed only when asked, and memoised on the state: a second read visits
// nothing.
import type { GanttLink, GanttTask } from "../document/types";
import { defineFeature, type GanttFeature } from "../features/define-feature";
import type { Queries } from "../state/queries";
import { freeze, type GanttState } from "../state/state";
import { spanOf } from "../state/times";

/** The tasks a pass visited (the work-count tests read it). */
export const criticalWork = { visits: 0 };

interface Critical {
    readonly slack: ReadonlyMap<string, number>;
    readonly tasks: readonly string[];
    readonly links: ReadonlySet<string>;
}

const memo = new WeakMap<object, Critical>();

/** The critical path of a state. */
function criticalOf(state: GanttState, q: Queries): Critical {
    let found = memo.get(state);
    if (found) return found;
    const zone = q.derived().zone;
    const time = q.time();
    const spans = new Map<string, { start: number; end: number }>();
    for (const task of state.tasks) {
        const span = task.type !== "summary" && spanOf(task as GanttTask, zone);
        if (span) spans.set(task.id, span);
    }
    let finish = Number.NEGATIVE_INFINITY;
    for (const span of spans.values()) finish = Math.max(finish, span.end);
    const out = new Map<string, GanttLink[]>();
    const into = new Map<string, GanttLink[]>();
    const pending = new Map<string, number>();
    const add = (
        map: Map<string, GanttLink[]>,
        key: string,
        link: GanttLink,
    ) => {
        const list = map.get(key);
        if (list) list.push(link);
        else map.set(key, [link]);
    };
    for (const link of state.links) {
        if (!spans.has(link.fromTaskId) || !spans.has(link.toTaskId)) continue;
        add(out, link.fromTaskId, link);
        add(into, link.toTaskId, link);
        pending.set(link.fromTaskId, (pending.get(link.fromTaskId) ?? 0) + 1);
    }
    // backward, from the tasks with no successor: latest finish = the tightest constraint
    const late = new Map<string, number>();
    const ready = [...spans.keys()].filter((id) => !pending.get(id));
    for (let id = ready.pop(); id !== undefined; id = ready.pop()) {
        criticalWork.visits++;
        const span = spans.get(id) as { start: number; end: number };
        const length = time.duration(span.start, span.end);
        let lf = finish;
        for (const link of out.get(id) ?? []) {
            const s = spans.get(link.toTaskId) as {
                start: number;
                end: number;
            };
            const sLate = late.get(link.toTaskId) as number;
            const sLength = time.duration(s.start, s.end);
            // the successor's latest start or finish, back by the lag
            const bound = time.add(
                link.type.endsWith("start") ? time.add(sLate, -sLength) : sLate,
                -(link.lag ?? 0),
            );
            lf = Math.min(
                lf,
                link.type.startsWith("finish")
                    ? bound
                    : time.add(bound, length),
            );
        }
        late.set(id, lf);
        for (const link of into.get(id) ?? []) {
            const n = (pending.get(link.fromTaskId) ?? 1) - 1;
            pending.set(link.fromTaskId, n);
            if (n === 0) ready.push(link.fromTaskId);
        }
    }
    const slack = new Map<string, number>();
    for (const [id, span] of spans) {
        slack.set(id, time.duration(span.end, late.get(id) ?? finish));
    }
    const links = new Set<string>();
    for (const link of state.links) {
        const a = spans.get(link.fromTaskId);
        const b = spans.get(link.toTaskId);
        if (
            !a ||
            !b ||
            (slack.get(link.fromTaskId) ?? 1) > 0 ||
            (slack.get(link.toTaskId) ?? 1) > 0
        ) {
            continue;
        }
        const from = link.type.startsWith("finish") ? a.end : a.start;
        const to = link.type.endsWith("start") ? b.start : b.end;
        if (time.add(from, link.lag ?? 0) >= to) links.add(link.id);
    }
    found = {
        slack,
        tasks: freeze([...slack].filter(([, s]) => s <= 0).map(([id]) => id)),
        links,
    };
    memo.set(state, found);
    return found;
}

/** The critical path feature; requires `scheduling()`. */
export function criticalPath(): GanttFeature<"criticalPath"> {
    const critical = (state: GanttState, q: Queries, id: string) =>
        (criticalOf(state, q).slack.get(id) ?? 1) <= 0;
    return defineFeature({
        name: "criticalPath",
        requires: ["scheduling"],
        get: {
            "critical-tasks": (state, _: never, q) =>
                criticalOf(state, q).tasks,
            "task-slack-by": (
                state,
                { taskId }: { readonly taskId: string },
                q,
            ) => criticalOf(state, q).slack.get(taskId),
        },
        is: {
            "task-critical": (
                state,
                { taskId }: { readonly taskId: string },
                q,
            ) => critical(state, q, taskId),
            "link-critical": (
                state,
                { linkId }: { readonly linkId: string },
                q,
            ) => criticalOf(state, q).links.has(linkId),
        },
        attributes: {
            row: (into, id, state, q) => {
                if (critical(state, q, id)) into["data-critical"] = "";
            },
            bar: (into, id, state, q) => {
                if (critical(state, q, id)) into["data-critical"] = "";
            },
            link: (into, id, state, q) => {
                if (criticalOf(state, q).links.has(id))
                    into["data-critical"] = "";
            },
        },
    });
}
