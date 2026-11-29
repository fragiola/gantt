import { Component, input } from "@angular/core";
import { type GanttTask, injectGanttValue } from "@fragiola/gantt-angular";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "#/components/ui/tooltip";
import type { Types } from "../_kit/data";
import { nameOf, percent, spanText } from "../_kit/format";
import * as styles from "./styles";

// The bar's tooltip: its trigger is the element it sits on, which covers the bar
// (`<span [barTooltip]="task" [class]="styles.trigger">`).
@Component({
    selector: "[barTooltip]",
    imports: [TooltipContent],
    hostDirectives: [Tooltip, TooltipTrigger],
    template: `
        <kit-tooltip-content [class]="styles.tooltip">
            <strong>{{ nameOf(task()) }}</strong>
            <span>{{ spanText(span()) }}</span>
            @if (task().type === "task") {
                <span>{{ percent(task().progress) + " done" }}</span>
            }
        </kit-tooltip-content>
    `,
})
export class BarTooltip {
    readonly task = input.required<GanttTask<Types>>({ alias: "barTooltip" });
    protected readonly styles = styles;
    protected readonly nameOf = nameOf;
    protected readonly percent = percent;
    protected readonly spanText = spanText;
    protected readonly span = injectGanttValue((model) =>
        model.get("task-span-by", { taskId: this.task().id }),
    );
}
