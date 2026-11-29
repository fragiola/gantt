import { Component, input } from "@angular/core";
import { type GanttFeature, injectGanttValue } from "@fragiola/gantt-angular";
import type { Types } from "../_kit/data";
import { spanText } from "../_kit/format";

// A task's dates and its slack (critical: none), read from the model. It fills the list cell it
// sits on: `<div [ganttCell]="1" [slack]="task.id">`.
@Component({
    selector: "[slack]",
    template: `{{ text() }}`,
})
export class Slack {
    readonly slack = input.required<string>();
    protected readonly text = injectGanttValue<
        string,
        Types,
        readonly [GanttFeature<"criticalPath">]
    >((model) => {
        const span = model.get("task-span-by", { taskId: this.slack() });
        const slack = model.get("task-slack-by", { taskId: this.slack() });
        const days = Math.round((slack ?? 0) / 1440);
        return `${spanText(span)} · ${
            slack === undefined ? "" : days <= 0 ? "critical" : `${days}d slack`
        }`;
    });
}
