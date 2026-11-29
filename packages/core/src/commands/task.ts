// The task commands (D7, D8): add, update, move, resize, progress, remove, expand, data, flags.
import { DAY, MINUTE } from "../dates/plain-date";
import { formatValue, isDay, parseValue, shiftValue } from "../dates/values";
import type { GanttLink, GanttTask, TaskFlags } from "../document/types";
import { featureFieldIssues, taskIssues } from "../document/validate-gantt";
import type { Draft } from "../model/draft";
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
import type { CommandResult, CoreCommands } from "./types";

type P<C extends keyof CoreCommands> = CoreCommands[C]["payload"];

const NULLABLE_FLAGS = {
    editable: orNull(BOOLEAN),
    movable: orNull(BOOLEAN),
    resizable: orNull(BOOLEAN),
    linkable: orNull(BOOLEAN),
    deletable: orNull(BOOLEAN),
} as const;

const TYPES = ["task", "summary", "milestone"];

/**
 * A command on one task (`taskId` and `properties`, `required` among them): the task looked up,
 * a type outside `types` refused (its type is the reason), the edit permitted by `flag` (none: a
 * view change), then `write`: its failure or its value, `{ taskId }` by default.
 */
function onTask<
    C extends keyof CoreCommands,
    const Pr,
    const Rq extends readonly string[],
>(
    name: C,
    description: string,
    properties: Pr,
    required: Rq,
    flag: keyof TaskFlags | "",
    write: (
        task: GanttTask,
        payload: P<C>,
        d: Draft,
    ) => CommandResult | undefined,
    types = TYPES,
) {
    return defineCommand({
        name,
        description,
        payloadSchema: obj({ taskId: ID, ...(properties as Pr) }, [
            "taskId",
            ...required,
        ] as const),
        resultSchema: TASK_RESULT,
        reduce(input: unknown, { d }) {
            const payload = input as P<C>;
            const taskId = (payload as { taskId: string }).taskId;
            const task = lookup(d, taskId);
            return failed(task)
                ? task
                : !types.includes(task.type)
                  ? refuse(task.type, taskId)
                  : (flag && permit(d, task, flag)) ||
                    write(task, payload, d) ||
                    ok({ taskId });
        },
    });
}

export const taskAdd = defineCommand({
    name: "task.add",
    description:
        "Adds a task (a task has start and end, a summary none, a milestone a start) under a summary or the root, at an index (default last).",
    payloadSchema: obj(
        {
            task: obj({ id: ID, parentId: ID, ...TASK_FIELDS }, ["type"]),
            to: obj({ parentId: ID, index: { type: "integer", minimum: 0 } }),
        },
        ["task"],
    ),
    resultSchema: obj({ id: ID }, ["id"]),
    reduce({ task, to }: P<"task.add">, { d, f }) {
        const parentId = to?.parentId ?? task.parentId;
        const parent = parentId === undefined ? undefined : d.task(parentId);
        const id = task.id ?? d.ids.next("task", (id) => !!d.task(id));
        const { parentId: _, ...own } = task;
        const next = (
            parent ? { ...own, id, parentId } : { ...own, id }
        ) as GanttTask;
        const bad =
            permit(d) ||
            (parentId !== undefined && !parent
                ? missing(parentId, "/to/parentId")
                : parent && parent.type !== "summary"
                  ? refuse("not-summary", parentId)
                  : d.task(id)
                    ? fail("invalid_payload", "is a duplicate id", "/task/id")
                    : invalid([
                          ...featureFieldIssues(
                              task,
                              "tasks",
                              f.installed,
                              "/task",
                          ),
                          ...taskIssues(next, "/task", d.resolved().timeZone),
                      ]));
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

export const taskUpdate = onTask(
    "task.update",
    "Changes some fields of a task, keeping the others; null removes an optional field.",
    {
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
    ["fields"],
    "editable",
    (task, { taskId, fields }, d) => {
        const next = merge(task, fields);
        // dates written by an update are a move or a resize: their flags decide too
        const denied =
            (next.start !== task.start && permit(d, task, "movable")) ||
            (next.end !== task.end && permit(d, task, "resizable"));
        if (denied) return denied;
        return next.type !== task.type && d.index().kids.get(taskId)?.length
            ? refuse("has-children", taskId)
            : next.type === "summary" &&
                task.type !== "summary" &&
                d.links.some(
                    (l) => l.fromTaskId === taskId || l.toTaskId === taskId,
                )
              ? refuse("linked", taskId)
              : (invalid(taskIssues(next, "/fields", d.resolved().timeZone)) ??
                d.put(next));
    },
);

export const taskMove = {
    ...onTask(
        "task.move",
        "Moves a task keeping its duration: to a start, or by days (keeping the wall clock) and minutes. A summary moves its whole subtree.",
        { start: VALUE, delta: obj({ days: INTEGER, minutes: INTEGER }) },
        [],
        "movable",
        (task, payload, d) => {
            const zone = d.resolved().timeZone;
            const ids = (
                task.type === "summary" ? descendantsOf(d, task.id) : [task.id]
            ).filter((id) => d.task(id)?.type !== "summary");
            // every task a summary's move takes along must be movable too
            for (const id of ids) {
                const denied =
                    id === task.id
                        ? undefined
                        : permit(d, d.task(id), "movable");
                if (denied) return denied;
            }
            const spans = ids.map((id) =>
                spanOf(d.task(id) as GanttTask, zone),
            );
            const first = Math.min(
                ...spans.map((span) => span?.start ?? Infinity),
            );
            const target =
                payload.start === undefined
                    ? first
                    : parseValue(payload.start, zone);
            if (
                (payload.start === undefined) ===
                (payload.delta === undefined)
            ) {
                return fail("invalid_payload", "takes a start or a delta", "");
            }
            if (target === undefined)
                return fail("invalid_payload", "is not a date", "/start");
            if (first === Infinity) return refuse("no-dates", task.id);
            const { days = 0, minutes = 0 } = payload.delta ?? {};
            const shift = (t: number) =>
                [target - first, days * DAY, minutes * MINUTE].reduce(
                    (v, delta) => shiftValue(v, delta, zone),
                    t,
                );
            const time = d.time();
            ids.forEach((id, i) => {
                const span = spans[i];
                const one = d.task(id) as GanttTask;
                if (!span) return;
                const start = time.startAt(shift(span.start));
                d.put({
                    ...one,
                    start: formatValue(start, zone, isDay(one.start ?? "")),
                    ...(one.type === "milestone"
                        ? {}
                        : {
                              end: formatValue(
                                  time.moveEnd(span.start, span.end, start),
                                  zone,
                                  isDay(one.end ?? ""),
                              ),
                          }),
                });
            });
            return ok({ taskIds: ids });
        },
    ),
    resultSchema: obj({ taskIds: IDS }, ["taskIds"]),
};

export const taskResize = onTask(
    "task.resize",
    "Moves the start or the end of a task to a date, keeping the other.",
    { edge: { enum: ["start", "end"] }, to: VALUE },
    ["edge", "to"],
    "resizable",
    (task, { edge, to }, d) => {
        const next = { ...task, [edge]: to };
        const [bad] = taskIssues(next, "", d.resolved().timeZone);
        return bad ? fail("invalid_payload", bad.message, "/to") : d.put(next);
    },
    ["task"],
);

export const taskSetProgress = onTask(
    "task.set-progress",
    "Sets a task's progress, from 0 to 1.",
    { progress: PROGRESS },
    ["progress"],
    "editable",
    (task, { progress }, d) => d.put({ ...task, progress }),
    ["task"],
);

export const taskRemove = {
    ...onTask(
        "task.remove",
        "Removes a task with its whole branch and every link touching them.",
        {},
        [],
        "deletable",
        (_, { taskId }, d) => {
            const gone = new Set([taskId, ...descendantsOf(d, taskId)]);
            for (const id of gone) {
                const denied =
                    id === taskId
                        ? undefined
                        : permit(d, d.task(id), "deletable");
                if (denied) return denied;
            }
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
    ),
    resultSchema: obj({ taskIds: IDS, linkIds: IDS }, ["taskIds", "linkIds"]),
};

export const taskSetExpanded = onTask(
    "task.set-expanded",
    "Expands or collapses a summary (a view change, allowed when readonly).",
    { expanded: BOOLEAN },
    ["expanded"],
    "",
    (task, { expanded }, d) =>
        (task.expanded ?? true) === expanded
            ? undefined
            : d.put({ ...task, expanded }),
    ["summary"],
);

export const taskSetData = onTask(
    "task.set-data",
    "Replaces a task's data (any JSON).",
    { data: DATA },
    ["data"],
    "editable",
    (task, { data }, d) => d.put({ ...task, data } as GanttTask),
);

export const taskSetFlags = onTask(
    "task.set-flags",
    "Sets a task's permission flags; null removes one.",
    { flags: obj(NULLABLE_FLAGS) },
    ["flags"],
    "",
    (task, { flags }, d) =>
        d.resolved().readonly ? refuse("readonly") : d.put(merge(task, flags)),
);
