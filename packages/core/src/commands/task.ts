// The task commands (D7, D8): add, update, move, resize, progress, remove, expand, data, flags.
import { DAY, MINUTE } from "../dates/plain-date";
import { formatValue, isDay, parseValue, shiftValue } from "../dates/values";
import type { GanttLink, GanttTask } from "../document/types";
import { featureFieldIssues, taskIssues } from "../document/validate-gantt";
import {
    BOOLEAN,
    DATA,
    ID,
    IDS,
    INTEGER,
    obj,
    orNull,
    PROGRESS,
    STRING,
    TASK_FIELDS,
    TASK_RESULT,
    TASK_TYPE,
    VALUE,
} from "../schema/fragments";
import { spanOf } from "../state/times";
import { defineCommand, fail, invalid, missing, ok, refuse } from "./define";
import { descendantsOf, failed, lookup, merge, permit } from "./rules";
import type { CoreCommands } from "./types";

type P<C extends keyof CoreCommands> = CoreCommands[C]["payload"];

const NULLABLE_FLAGS = {
    editable: orNull(BOOLEAN),
    movable: orNull(BOOLEAN),
    resizable: orNull(BOOLEAN),
    linkable: orNull(BOOLEAN),
    deletable: orNull(BOOLEAN),
} as const;

export const taskAdd = defineCommand({
    name: "task.add",
    description:
        "Adds a task (type task: start and end; summary: dates from its children; milestone: a start) under a summary or at the root, at an index among its siblings (default last).",
    payloadSchema: obj(
        {
            task: obj({ id: ID, parentId: ID, ...TASK_FIELDS }, ["type"]),
            to: obj({ parentId: ID, index: { type: "integer", minimum: 0 } }),
        },
        ["task"],
    ),
    resultSchema: obj({ id: ID }, ["id"]),
    reduce({ task, to }: P<"task.add">, { d, f }) {
        const denied = permit(d);
        if (denied) return denied;
        const parentId = to?.parentId ?? task.parentId;
        const parent = parentId === undefined ? undefined : d.task(parentId);
        if (parentId !== undefined && !parent)
            return missing(parentId, "/to/parentId");
        if (parent && parent.type !== "summary")
            return refuse("not-summary", parentId);
        const id = task.id ?? d.ids.next("task", (id) => !!d.task(id));
        if (d.task(id))
            return fail("invalid_payload", "is a duplicate id", "/task/id");
        const { parentId: _, ...own } = task;
        const next = {
            ...own,
            id,
            ...(parent ? { parentId } : {}),
        } as GanttTask;
        const bad = invalid([
            ...featureFieldIssues(task, "tasks", f.installed, "/task"),
            ...taskIssues(next, "/task", d.resolved().timeZone),
        ]);
        if (bad) return bad;
        const { pos, kids } = d.index();
        const siblings = kids.get(parentId ?? "") ?? [];
        const before = siblings[to?.index ?? siblings.length];
        const last = siblings[siblings.length - 1] ?? parentId;
        const tasks = [...d.tasks];
        tasks.splice(
            before !== undefined
                ? (pos.get(before) as number)
                : last !== undefined
                  ? (pos.get(last) as number) + 1
                  : tasks.length,
            0,
            next,
        );
        d.setTasks(tasks);
        return ok({ id });
    },
});

export const taskUpdate = defineCommand({
    name: "task.update",
    description:
        "Changes some fields of a task, keeping the others; null removes an optional field.",
    payloadSchema: obj(
        {
            taskId: ID,
            fields: obj({
                type: TASK_TYPE,
                start: orNull(VALUE),
                end: orNull(VALUE),
                progress: orNull(PROGRESS),
                expanded: orNull(BOOLEAN),
                manual: orNull(BOOLEAN),
                kind: orNull(STRING),
                data: DATA,
                ...NULLABLE_FLAGS,
            }),
        },
        ["taskId", "fields"],
    ),
    resultSchema: TASK_RESULT,
    reduce({ taskId, fields }: P<"task.update">, { d }) {
        const task = lookup(d, taskId);
        if (failed(task)) return task;
        const denied = permit(d, task);
        if (denied) return denied;
        const next = merge(task, fields);
        if (next.type !== task.type) {
            if (d.index().kids.get(taskId)?.length)
                return refuse("has-children", taskId);
            if (
                next.type === "summary" &&
                d.links.some(
                    (l) => l.fromTaskId === taskId || l.toTaskId === taskId,
                )
            ) {
                return refuse("linked", taskId);
            }
        }
        const bad = invalid(taskIssues(next, "/fields", d.resolved().timeZone));
        if (bad) return bad;
        d.put(next);
        return ok({ taskId });
    },
});

export const taskMove = defineCommand({
    name: "task.move",
    description:
        "Moves a task keeping its duration: to a start, or by days (keeping the wall clock) and minutes. A summary moves its whole subtree.",
    payloadSchema: {
        anyOf: [
            obj({ taskId: ID, start: VALUE }, ["taskId", "start"]),
            obj(
                { taskId: ID, delta: obj({ days: INTEGER, minutes: INTEGER }) },
                ["taskId", "delta"],
            ),
        ],
    },
    resultSchema: obj({ taskIds: IDS }, ["taskIds"]),
    reduce(payload: P<"task.move">, { d, f }) {
        const task = lookup(d, payload.taskId);
        if (failed(task)) return task;
        const denied = permit(d, task, "movable");
        if (denied) return denied;
        const zone = d.resolved().timeZone;
        const ids = (
            task.type === "summary" ? descendantsOf(d, task.id) : [task.id]
        ).filter((id) => d.task(id)?.type !== "summary");
        const spans = ids.map((id) => spanOf(d.task(id) as GanttTask, zone));
        const first = Math.min(...spans.map((span) => span?.start ?? Infinity));
        if (first === Infinity) return refuse("no-dates", task.id);
        let shift = (t: number) => t;
        if ("start" in payload) {
            const target = parseValue(payload.start, zone);
            if (target === undefined)
                return fail("invalid_payload", "is not a date", "/start");
            shift = (t) => shiftValue(t, target - first, zone);
        } else {
            const { days = 0, minutes = 0 } = payload.delta;
            shift = (t) =>
                shiftValue(
                    shiftValue(t, days * DAY, zone),
                    minutes * MINUTE,
                    zone,
                );
        }
        const time = f.time?.(d.settings);
        ids.forEach((id, i) => {
            const span = spans[i];
            const one = d.task(id) as GanttTask;
            if (!span) return;
            const start = time
                ? time.startAt(shift(span.start))
                : shift(span.start);
            const end =
                one.type === "milestone"
                    ? undefined
                    : time
                      ? time.moveEnd(span.start, span.end, start)
                      : shift(span.end);
            d.put({
                ...one,
                start:
                    "start" in payload && one === task && !time
                        ? payload.start
                        : formatValue(start, zone, isDay(one.start ?? "")),
                ...(end === undefined
                    ? {}
                    : { end: formatValue(end, zone, isDay(one.end ?? "")) }),
            });
        });
        return ok({ taskIds: ids });
    },
});

export const taskResize = defineCommand({
    name: "task.resize",
    description:
        "Moves the start or the end of a task to a date, keeping the other. A summary or a milestone cannot be resized.",
    payloadSchema: obj(
        { taskId: ID, edge: { enum: ["start", "end"] }, to: VALUE },
        ["taskId", "edge", "to"],
    ),
    resultSchema: TASK_RESULT,
    reduce({ taskId, edge, to }: P<"task.resize">, { d }) {
        const task = lookup(d, taskId);
        if (failed(task)) return task;
        if (task.type !== "task") return refuse(task.type, taskId);
        const denied = permit(d, task, "resizable");
        if (denied) return denied;
        const next = { ...task, [edge]: to };
        const [bad] = taskIssues(next, "", d.resolved().timeZone);
        if (bad) return fail("invalid_payload", bad.message, "/to");
        d.put(next);
        return ok({ taskId });
    },
});

export const taskSetProgress = defineCommand({
    name: "task.set-progress",
    description:
        "Sets a task's progress, from 0 to 1 (not a summary's or a milestone's).",
    payloadSchema: obj({ taskId: ID, progress: PROGRESS }, [
        "taskId",
        "progress",
    ]),
    resultSchema: TASK_RESULT,
    reduce({ taskId, progress }: P<"task.set-progress">, { d }) {
        const task = lookup(d, taskId);
        if (failed(task)) return task;
        if (task.type !== "task") return refuse(task.type, taskId);
        const denied = permit(d, task);
        if (denied) return denied;
        d.put({ ...task, progress });
        return ok({ taskId });
    },
});

export const taskRemove = defineCommand({
    name: "task.remove",
    description:
        "Removes a task with its whole branch and every link touching them.",
    payloadSchema: obj({ taskId: ID }, ["taskId"]),
    resultSchema: obj({ taskIds: IDS, linkIds: IDS }, ["taskIds", "linkIds"]),
    reduce({ taskId }: P<"task.remove">, { d }) {
        const task = lookup(d, taskId);
        if (failed(task)) return task;
        const denied = permit(d, task, "deletable");
        if (denied) return denied;
        const gone = new Set([taskId, ...descendantsOf(d, taskId)]);
        const linkIds: string[] = [];
        const links: GanttLink[] = [];
        for (const link of d.links) {
            if (gone.has(link.fromTaskId) || gone.has(link.toTaskId))
                linkIds.push(link.id);
            else links.push(link);
        }
        d.setTasks(d.tasks.filter((one) => !gone.has(one.id)));
        d.setLinks(links);
        return ok({ taskIds: [...gone], linkIds });
    },
});

export const taskSetExpanded = defineCommand({
    name: "task.set-expanded",
    description:
        "Expands or collapses a summary (a view change, allowed when readonly).",
    payloadSchema: obj({ taskId: ID, expanded: BOOLEAN }, [
        "taskId",
        "expanded",
    ]),
    resultSchema: TASK_RESULT,
    reduce({ taskId, expanded }: P<"task.set-expanded">, { d }) {
        const task = lookup(d, taskId);
        if (failed(task)) return task;
        if (task.type !== "summary") return refuse("not-summary", taskId);
        if ((task.expanded ?? true) !== expanded) d.put({ ...task, expanded });
        return ok({ taskId });
    },
});

export const taskSetData = defineCommand({
    name: "task.set-data",
    description: "Replaces a task's data (any JSON).",
    payloadSchema: obj({ taskId: ID, data: DATA }, ["taskId", "data"]),
    resultSchema: TASK_RESULT,
    reduce({ taskId, data }: P<"task.set-data">, { d }) {
        const task = lookup(d, taskId);
        if (failed(task)) return task;
        const denied = permit(d, task);
        if (denied) return denied;
        d.put({ ...task, data } as GanttTask);
        return ok({ taskId });
    },
});

export const taskSetFlags = defineCommand({
    name: "task.set-flags",
    description:
        "Sets a task's permission flags; null removes one (its editable, then settings.readonly, decide).",
    payloadSchema: obj({ taskId: ID, flags: obj(NULLABLE_FLAGS) }, [
        "taskId",
        "flags",
    ]),
    resultSchema: TASK_RESULT,
    reduce({ taskId, flags }: P<"task.set-flags">, { d }) {
        const task = lookup(d, taskId);
        if (failed(task)) return task;
        if (d.resolved().readonly) return refuse("readonly");
        d.put(merge(task, flags));
        return ok({ taskId });
    },
});
