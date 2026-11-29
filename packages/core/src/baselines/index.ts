// @fragiola/gantt/baselines: `baselines()` (D21). A task's `baseline` (`{ start, end }`, its planned
// dates) is a document field; `task.set-baseline` sets one (its current dates by default, null
// removes it), `project.set-baseline` snapshots every dated task in one step, and
// `baseline-bar-by` places the baseline beside the bar.
import { defineCommand, ok } from "../commands/define";
import { failed, lookup, permit } from "../commands/rules";
import type { GanttTask } from "../document/types";
import { taskIssues } from "../document/validate-gantt";
import { defineFeature, type GanttFeature } from "../features/define-feature";
import type { Draft } from "../model/draft";
import { xOf } from "../scale/axis";
import {
    arr,
    ID,
    IDS,
    obj,
    orNull,
    RANGE,
    TASK_RESULT,
} from "../schema/fragments";

/** Sets the task's baseline to its own dates. */
function snapshot(d: Draft, task: GanttTask): boolean {
    if (task.type === "summary" || task.start === undefined) return false;
    d.put({
        ...task,
        baseline: { start: task.start, end: task.end ?? task.start },
    });
    return true;
}

/** The baselines feature. */
export function baselines(): GanttFeature<"baselines"> {
    return defineFeature({
        name: "baselines",
        commands: [
            defineCommand({
                name: "task.set-baseline",
                description:
                    "Sets a task's baseline (its planned dates): the given range, its current dates when absent; null removes it.",
                payloadSchema: obj({ taskId: ID, baseline: orNull(RANGE) }, [
                    "taskId",
                ]),
                resultSchema: TASK_RESULT,
                reduce(
                    {
                        taskId,
                        baseline,
                    }: {
                        readonly taskId: string;
                        readonly baseline?: {
                            readonly start: string;
                            readonly end: string;
                        } | null;
                    },
                    { d },
                ) {
                    const task = lookup(d, taskId);
                    if (failed(task)) return task;
                    const denied = permit(d, task);
                    if (denied) return denied;
                    if (baseline === undefined) snapshot(d, task);
                    else {
                        const { baseline: _, ...own } = task;
                        const next = (
                            baseline ? { ...own, baseline } : own
                        ) as GanttTask;
                        const issues = taskIssues(
                            next,
                            "",
                            d.resolved().timeZone,
                        );
                        if (issues[0])
                            return {
                                ok: false,
                                error: {
                                    code: "invalid_payload",
                                    message: issues[0].message,
                                    path: "/baseline",
                                },
                            };
                        d.put(next);
                    }
                    return ok({ taskId });
                },
            }),
            defineCommand({
                name: "project.set-baseline",
                description:
                    "Sets the baseline of every dated task (or of the given ones) to its current dates, in one step.",
                payloadSchema: obj({ taskIds: arr(ID) }),
                resultSchema: obj({ taskIds: IDS }, ["taskIds"]),
                reduce(
                    { taskIds }: { readonly taskIds?: readonly string[] },
                    { d },
                ) {
                    const done: string[] = [];
                    for (const task of taskIds
                        ? taskIds.map((id) => d.task(id))
                        : d.tasks) {
                        if (task && !permit(d, task) && snapshot(d, task))
                            done.push(task.id);
                    }
                    return ok({ taskIds: done });
                },
            }),
        ],
        get: {
            "baseline-bar-by"(
                state,
                { taskId }: { readonly taskId: string },
                q,
            ) {
                const dv = q.derived();
                const row = dv.rowIndex(taskId);
                const baseline = q.task(taskId)?.baseline;
                if (row < 0 || !baseline) return undefined;
                const a = dv.axis();
                const start = xOf(a, q.parse(baseline.start));
                void state;
                return {
                    taskId,
                    inlineStart: start,
                    width: xOf(a, q.parse(baseline.end)) - start,
                    row,
                };
            },
        },
    });
}
