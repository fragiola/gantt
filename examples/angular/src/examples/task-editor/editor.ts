import { Component, computed, input, output } from "@angular/core";
import type { GanttModel, GanttTask } from "@fragiola/gantt-angular";
import { DIALOG } from "#/components/ui/dialog";
import type { Types } from "../_kit/data";
import { TaskEditorForm } from "./editor-form";
import * as styles from "./styles";

// The task editor: a dialog of the app's (the package ships none), opened by a click on a task.
// Saving runs one `batch` (its name with `task.set-data`, its dates and progress with
// `task.update`): one step, refused as a whole when a date is wrong (the end before the start).
// The finish is shown inclusive (the task's last day); the document's end is the day after.
@Component({
    selector: "task-editor",
    imports: [DIALOG, TaskEditorForm],
    host: { class: "contents" },
    template: `
        <ng-template kitDialog [open]="task() !== undefined" (openChange)="onOpenChange($event)">
            <div kitDialogBackdrop></div>
            <kit-dialog-content>
                <!-- a new form for each task: its fields start from that task -->
                @for (current of tasks(); track current.id) {
                    <form [taskEditorForm]="current" [model]="model()" [class]="styles.form" (closed)="closed.emit()"></form>
                }
            </kit-dialog-content>
        </ng-template>
    `,
})
export class TaskEditor {
    readonly model = input.required<GanttModel<Types>>();
    readonly task = input.required<GanttTask<Types> | undefined>();
    readonly closed = output<void>();
    protected readonly styles = styles;
    protected readonly tasks = computed(() => {
        const task = this.task();
        return task ? [task] : [];
    });

    protected onOpenChange(open: boolean): void {
        if (!open) this.closed.emit();
    }
}
