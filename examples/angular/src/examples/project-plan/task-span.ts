import { Component, input } from "@angular/core";
import { injectGanttValue } from "@fragiola/gantt-angular";
import { spanDays, spanStart } from "../_kit/format";

// A task's start and length: its own, or a summary's derived span (read from the model). It fills
// the list cell it sits on: `<div [ganttCell]="1" [taskSpan]="task.id" part="start">`.
@Component({
    selector: "[taskSpan]",
    template: `{{ part() === "start" ? spanStart(span()) : spanDays(span()) }}`,
})
export class TaskSpan {
    readonly taskSpan = input.required<string>();
    readonly part = input.required<"start" | "length">();
    protected readonly spanStart = spanStart;
    protected readonly spanDays = spanDays;
    protected readonly span = injectGanttValue((model) =>
        model.get("task-span-by", { taskId: this.taskSpan() }),
    );
}
