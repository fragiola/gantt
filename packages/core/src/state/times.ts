// A task's own dates on the axis, parsed once per task object and zone (D10: memoised on identity).
import { parseValue } from "../dates/values";
import type { GanttTask } from "../document/types";

/** A span on the axis (wall-clock ms), `end` exclusive (`start` for a milestone). */
export interface Span {
    readonly start: number;
    readonly end: number;
}

const parsed = new WeakMap<object, { zone: string; span: Span | undefined }>();

/** The task's own span: `undefined` for a summary (derived) or an invalid value. */
export function spanOf(task: GanttTask, zone: string): Span | undefined {
    const memo = parsed.get(task);
    if (memo?.zone === zone) return memo.span;
    let span: Span | undefined;
    if (task.type !== "summary" && task.start !== undefined) {
        const start = parseValue(task.start, zone);
        const end =
            task.type === "milestone"
                ? start
                : task.end === undefined
                  ? undefined
                  : parseValue(task.end, zone);
        if (start !== undefined && end !== undefined) span = { start, end };
    }
    parsed.set(task, { zone, span });
    return span;
}
