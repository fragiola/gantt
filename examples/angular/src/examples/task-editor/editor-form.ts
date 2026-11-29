import { Component, input, linkedSignal, output, signal } from "@angular/core";
import type { GanttModel, GanttTask } from "@fragiola/gantt-angular";
import { Button } from "#/components/atoms/clickable";
import { Input } from "#/components/atoms/fields";
import { DIALOG } from "#/components/ui/dialog";
import { FIELD_PARTS } from "#/components/ui/field";
import type { Types } from "../_kit/data";
import { dayAfter, dayBefore, nameOf } from "../_kit/format";
import * as styles from "./styles";

// The editor's form, for one task: its fields start from the task, and Save runs one `batch`. It
// is the `<form>` it sits on (`<form [taskEditorForm]="task" [model]="model">`).
@Component({
    selector: "form[taskEditorForm]",
    imports: [Button, Input, DIALOG, FIELD_PARTS],
    host: { "(submit)": "submit($event)" },
    template: `
        <div kitDialogHeader>
            <h2 kitDialogTitle>Edit task</h2>
            <p kitDialogDescription>{{ nameOf(task()) }}</p>
        </div>
        <div kitDialogBody>
            <div kitField>
                <label kitFieldLabel>Name</label>
                <div kitFieldRow>
                    <div kitFieldBody>
                        <!-- the name field takes the focus as the dialog opens (React's autoFocus) -->
                        <input kitInput autofocus [(value)]="name" />
                    </div>
                </div>
            </div>
            @if (dated()) {
                <div kitField>
                    <label kitFieldLabel>{{ ranged() ? "Start" : "Date" }}</label>
                    <div kitFieldRow>
                        <div kitFieldBody>
                            <input kitInput [(value)]="start" type="date" required />
                        </div>
                    </div>
                </div>
            }
            @if (ranged()) {
                <div kitField>
                    <label kitFieldLabel>Finish</label>
                    <div kitFieldRow>
                        <div kitFieldBody>
                            <input kitInput [(value)]="finish" type="date" required />
                        </div>
                    </div>
                </div>
                <div kitField>
                    <label kitFieldLabel>Progress (%)</label>
                    <div kitFieldRow>
                        <div kitFieldBody>
                            <input kitInput [(value)]="progress" type="number" min="0" max="100" />
                        </div>
                    </div>
                </div>
            }
            @if (error()) {
                <p role="alert" [class]="styles.error">{{ error() }}</p>
            }
        </div>
        <div kitDialogFooter>
            <button kitButton variant="outline" kitDialogClose>Cancel</button>
            <button kitButton type="submit" [class]="styles.primary">Save</button>
        </div>
    `,
})
export class TaskEditorForm {
    readonly task = input.required<GanttTask<Types>>({
        alias: "taskEditorForm",
    });
    readonly model = input.required<GanttModel<Types>>();
    readonly closed = output<void>();
    protected readonly styles = styles;
    protected readonly nameOf = nameOf;
    protected readonly name = linkedSignal(() => nameOf(this.task()));
    protected readonly start = linkedSignal(
        () => this.task().start?.slice(0, 10) ?? "",
    );
    protected readonly finish = linkedSignal(() => {
        const end = this.task().end;
        return end ? dayBefore(end) : "";
    });
    protected readonly progress = linkedSignal(() =>
        String(Math.round((this.task().progress ?? 0) * 100)),
    );
    protected readonly error = signal("");
    protected readonly dated = () => this.task().type !== "summary";
    protected readonly ranged = () => this.task().type === "task";

    protected submit(event: Event): void {
        event.preventDefault();
        const task = this.task();
        const fields = this.ranged()
            ? {
                  start: this.start(),
                  end: dayAfter(this.finish()),
                  progress: Math.min(
                      1,
                      Math.max(0, Number(this.progress()) / 100),
                  ),
              }
            : this.dated()
              ? { start: this.start() }
              : {};
        const result = this.model().run("batch", {
            commands: [
                {
                    command: "task.set-data",
                    payload: {
                        taskId: task.id,
                        data: {
                            ...task.data,
                            name: this.name().trim() || nameOf(task),
                        },
                    },
                },
                ...(this.dated()
                    ? [
                          {
                              command: "task.update",
                              payload: { taskId: task.id, fields },
                          },
                      ]
                    : []),
            ],
        });
        if (result.ok) this.closed.emit();
        else this.error.set("The finish must be on or after the start.");
    }
}
