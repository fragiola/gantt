// @fragiola/gantt/reorder: `reorder()` (D22). `task.reorder` moves a task with its whole branch to
// an exact index among a summary's children (or the root's), `task.indent` under the summary just
// before it, `task.outdent` after its parent; a move into its own descendants is refused. Its engine
// part drags rows (a drop indicator: before, after, inside) and takes Alt+arrows.
import { defineCommand, missing, ok, refuse } from "../commands/define";
import { descendantsOf, failed, lookup, permit } from "../commands/rules";
import type { CommandResult } from "../commands/types";
import type { GanttTask } from "../document/types";
import { defineFeature, type GanttFeature } from "../features/define-feature";
import type { Draft } from "../model/draft";
import { ID, obj, TASK_RESULT } from "../schema/fragments";
import { reorderEngine } from "./reorder-engine";

/** Moves `taskId` to `index` among `parentId`'s children (the root without it). */
export function moveTask(
    d: Draft,
    taskId: string,
    parentId: string | undefined,
    index: number,
): CommandResult {
    const task = lookup(d, taskId);
    if (failed(task)) return task;
    const parent = parentId === undefined ? undefined : d.task(parentId);
    if (parentId !== undefined && !parent)
        return missing(parentId, "/to/parentId");
    if (parent && parent.type !== "summary")
        return refuse("not-summary", parentId);
    if (
        parentId === taskId ||
        (parentId && descendantsOf(d, taskId).includes(parentId))
    ) {
        return refuse("descendant", parentId);
    }
    const denied = permit(d, task);
    if (denied) return denied;
    const { parentId: _, ...own } = task;
    const next = (
        parentId === undefined ? own : { ...own, parentId }
    ) as GanttTask;
    const tasks = d.tasks.filter((one) => one.id !== taskId);
    const siblings = tasks.filter((one) => one.parentId === parentId);
    const before = siblings[index];
    const last = siblings[siblings.length - 1];
    const at = before
        ? tasks.indexOf(before)
        : last
          ? tasks.indexOf(last) + 1
          : parentId === undefined
            ? tasks.length
            : tasks.findIndex((one) => one.id === parentId) + 1;
    tasks.splice(at, 0, next);
    d.setTasks(tasks);
    return ok({ taskId });
}

/** The sibling list of a task, and its index in it. */
function placeOf(d: Draft, task: GanttTask): [readonly string[], number] {
    const siblings = d.index().kids.get(task.parentId ?? "") ?? [];
    return [siblings, siblings.indexOf(task.id)];
}

const ONE = obj({ taskId: ID }, ["taskId"]);

/** The reorder feature. */
export function reorder(): GanttFeature<"reorder"> {
    return defineFeature({
        name: "reorder",
        commands: [
            defineCommand({
                name: "task.reorder",
                description:
                    "Moves a task with its branch to an index among a summary's children (or the root's, without parentId).",
                payloadSchema: obj(
                    {
                        taskId: ID,
                        to: obj(
                            {
                                parentId: ID,
                                index: { type: "integer", minimum: 0 },
                            },
                            ["index"],
                        ),
                    },
                    ["taskId", "to"],
                ),
                resultSchema: TASK_RESULT,
                reduce: (
                    p: {
                        readonly taskId: string;
                        readonly to: {
                            readonly parentId?: string;
                            readonly index: number;
                        };
                    },
                    { d },
                ) => moveTask(d, p.taskId, p.to.parentId, p.to.index),
            }),
            defineCommand({
                name: "task.indent",
                description:
                    "Moves a task under the summary just before it, as its last child.",
                payloadSchema: ONE,
                resultSchema: TASK_RESULT,
                reduce({ taskId }: { readonly taskId: string }, { d }) {
                    const task = lookup(d, taskId);
                    if (failed(task)) return task;
                    const [siblings, i] = placeOf(d, task);
                    const prev = d.task(siblings[i - 1] ?? "");
                    if (prev?.type !== "summary")
                        return refuse("no-summary", taskId);
                    return moveTask(
                        d,
                        taskId,
                        prev.id,
                        d.index().kids.get(prev.id)?.length ?? 0,
                    );
                },
            }),
            defineCommand({
                name: "task.outdent",
                description: "Moves a task out of its parent, just after it.",
                payloadSchema: ONE,
                resultSchema: TASK_RESULT,
                reduce({ taskId }: { readonly taskId: string }, { d }) {
                    const task = lookup(d, taskId);
                    if (failed(task)) return task;
                    const parent = d.task(task.parentId ?? "");
                    if (!parent) return refuse("root", taskId);
                    return moveTask(
                        d,
                        taskId,
                        parent.parentId,
                        placeOf(d, parent)[1] + 1,
                    );
                },
            }),
        ],
        engine: reorderEngine,
    });
}
