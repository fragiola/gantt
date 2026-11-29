import { Component, computed, input } from "@angular/core";
import { type GanttTask, injectGantt } from "@fragiola/gantt-angular";
import type { Types } from "../_kit/data";
import { dayAfter, dayBefore, nameOf } from "../_kit/format";
import { injectSpanText } from "./span-text";
import * as styles from "./styles";

// A date field of a task: its start, or its inclusive finish. It fills the list cell it sits on:
// `<div [ganttCell]="1" [dateField]="task" edge="start">`.
@Component({
    selector: "[dateField]",
    template: `@if (derived()) {{{ text() }}} @else {<input
        type="date"
        [attr.aria-label]="nameOf(dateField()) + ' ' + edge()"
        [class]="styles.dateInput"
        [value]="value()"
        [attr.min]="min()"
        (input)="onChange($event)"
    />}`,
})
export class DateField {
    readonly dateField = input.required<GanttTask<Types>>();
    readonly edge = input.required<"start" | "finish">();
    protected readonly styles = styles;
    protected readonly nameOf = nameOf;
    private readonly model = injectGantt<Types>().model;
    protected readonly text = injectSpanText(
        () => this.dateField().id,
        () => this.edge(),
    );
    protected readonly derived = computed(
        () =>
            this.dateField().type === "summary" ||
            (this.edge() === "finish" && this.dateField().type !== "task"),
    );
    protected readonly value = computed(() =>
        this.edge() === "start"
            ? (this.dateField().start ?? "").slice(0, 10)
            : dayBefore(this.dateField().end ?? ""),
    );
    protected readonly min = computed(() =>
        this.edge() === "finish"
            ? (this.dateField().start ?? "").slice(0, 10)
            : undefined,
    );

    // React's onChange is the DOM's input event
    protected onChange(event: Event): void {
        const day = (event.target as HTMLInputElement).value;
        if (!day) return;
        this.model().run("task.update", {
            taskId: this.dateField().id,
            fields:
                this.edge() === "start"
                    ? { start: day }
                    : { end: dayAfter(day) },
        });
    }
}
