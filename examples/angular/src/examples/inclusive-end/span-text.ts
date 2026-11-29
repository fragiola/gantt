import type { Signal } from "@angular/core";
import { injectGanttValue } from "@fragiola/gantt-angular";
import { spanText } from "../_kit/format";

/**
 * A summary's derived start or finish, as text (an injection function: Vue's `span-text.vue`, a
 * text with no element of its own). Call it in an injection context.
 */
export function injectSpanText(
    taskId: () => string,
    edge: () => "start" | "finish",
): Signal<string> {
    return injectGanttValue((model) => {
        const span = model.get("task-span-by", { taskId: taskId() });
        if (!span) return "";
        return spanText(
            edge() === "start"
                ? { start: span.start, end: span.start }
                : { start: span.end - 86_400_000, end: span.end - 86_400_000 },
        );
    });
}
