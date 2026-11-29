import { Component, input } from "@angular/core";
import { injectGanttValue } from "@fragiola/gantt-angular";
import { spanText } from "../_kit/format";

// A task's dates and its working days, read from the model. It fills the list cell it sits on:
// `<div [ganttCell]="1" [working]="task.id">`.
@Component({
    selector: "[working]",
    template: `{{ text() }}`,
})
export class Working {
    readonly working = input.required<string>();
    protected readonly text = injectGanttValue((model) => {
        const span = model.get("task-span-by", { taskId: this.working() });
        const minutes =
            model.get("task-duration-by", { taskId: this.working() }) ?? 0;
        const days = Math.round(minutes / 1440);
        return minutes > 0
            ? `${spanText(span)} · ${days} ${days === 1 ? "day" : "days"}`
            : spanText(span);
    });
}
