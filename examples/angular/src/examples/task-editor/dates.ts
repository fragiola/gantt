import { Component, input } from "@angular/core";
import { injectGanttValue } from "@fragiola/gantt-angular";
import { spanText } from "../_kit/format";

// A task's dates, read from the model: a summary's follow its children. It fills the list cell it
// sits on: `<div [ganttCell]="1" [taskDates]="task.id">`.
@Component({
    selector: "[taskDates]",
    template: `{{ spanText(span()) }}`,
})
export class TaskDates {
    readonly taskDates = input.required<string>();
    protected readonly spanText = spanText;
    protected readonly span = injectGanttValue((model) =>
        model.get("task-span-by", { taskId: this.taskDates() }),
    );
}
