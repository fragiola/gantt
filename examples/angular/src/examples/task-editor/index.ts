import { Component, computed, signal } from "@angular/core";
import {
    createGanttModel,
    type EngineEvent,
    GANTT,
} from "@fragiola/gantt-angular";
import { LucideChevronRight } from "@lucide/angular";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectThemeRowHeight } from "../_kit/theme";
import { TaskDates } from "./dates";
import { TaskEditor } from "./editor";
import * as styles from "./styles";

// A task editor, as app code: a click on a task (its row or its bar, a press that is not a gesture:
// `(taskClick)`) opens a dialog of the app's to edit its name, its dates and its progress. Saving
// runs one `batch`, so a refused date changes nothing. The package ships no editor and no dialog.
@Component({
    selector: "example-task-editor",
    imports: [GANTT, LucideChevronRight, TaskDates, TaskEditor],
    host: { class: "contents" },
    template: `
        <div [class]="styles.page">
            <p [class]="styles.status">Click a task to edit it.</p>
            <div
                [ganttRoot]="model"
                columns="2"
                aria-label="Website launch"
                [class]="styles.root"
                (taskClick)="onTaskClick($event)"
                (keydown)="onKeydown($event)"
            >
                <div ganttScale [class]="styles.scale">
                    <ng-template ganttScaleItem let-index="index">
                        <div [ganttScaleRow]="index" [class]="styles.scaleRow">
                            <!-- the top scale row starts with the list's column headers; the lower rows
                                 keep the list's place, with no header of their own -->
                            @if (index === 0) {
                                <div role="columnheader" [class]="styles.listHeader">Task</div>
                                <div role="columnheader" [class]="styles.columnHeader" [style]="styles.column(1)">Dates</div>
                            } @else {
                                <div aria-hidden="true" [class]="styles.listSpacer"></div>
                            }
                            <ng-template ganttScaleRowItem let-cell>
                                <div
                                    [ganttScaleCell]="cell"
                                    #scaleCell="ganttScaleCell"
                                    [class]="scaleCell.state() && styles.scaleCell(scaleCell.state()!)"
                                >{{ labelOf(cell) }}</div>
                            </ng-template>
                        </div>
                    </ng-template>
                </div>
                <div ganttRows>
                    <ng-template ganttRowsItem [ganttRowsItemOf]="model" let-task>
                        <div ganttRow #row="ganttRow" [class]="styles.row(row.state())">
                            <div
                                ganttCell
                                #cell="ganttCell"
                                [class]="styles.nameCell(cell.state())"
                                [style]="styles.indent(cell.state())"
                            >
                                <span ganttToggle [class]="styles.toggle"><svg lucideChevronRight></svg></span>
                                <span [class]="styles.name">{{ nameOf(task) }}</span>
                            </div>
                            <div
                                [ganttCell]="1"
                                #dates="ganttCell"
                                [class]="styles.dataCell(dates.state())"
                                [style]="styles.column(1)"
                                [taskDates]="task.id"
                            ></div>
                            <div ganttTimelineCell [class]="styles.timeline" [attr.aria-label]="nameOf(task)">
                                <div *ganttBar="let bar" [class]="styles.bar(bar)">
                                    @if (task.type === "milestone") {
                                        <span [class]="styles.diamond"></span>
                                    } @else {
                                        <div ganttProgress [class]="styles.progress"></div>
                                    }
                                </div>
                            </div>
                        </div>
                    </ng-template>
                </div>
                <!-- the links' layer (aria-hidden), with the arrow its links end in -->
                <svg ganttLinks [class]="styles.links">
                    <defs>
                        <marker
                            id="task-editor-arrow"
                            viewBox="0 0 8 8"
                            refX="7"
                            refY="4"
                            markerWidth="5"
                            markerHeight="5"
                            orient="auto-start-reverse"
                        >
                            <path d="M0 0L8 4L0 8z" [class]="styles.arrow" />
                        </marker>
                    </defs>
                    <ng-template ganttLinksItem let-linkId>
                        <svg:path [ganttLink]="linkId" [class]="styles.link" marker-end="url(#task-editor-arrow)" />
                    </ng-template>
                </svg>
            </div>
            <task-editor [model]="model" [task]="task()" (closed)="editing.set(null)" />
        </div>
    `,
})
export default class TaskEditorExample {
    protected readonly styles = styles;
    protected readonly labelOf = labelOf;
    protected readonly nameOf = nameOf;
    protected readonly model = createGanttModel<Types>(launchPlan(), { now });
    protected readonly editing = signal<string | null>(null);
    protected readonly task = computed(() => {
        const id = this.editing();
        return id === null ? undefined : this.model.get("task-by", { id });
    });

    constructor() {
        injectThemeRowHeight(this.model);
    }

    protected onTaskClick(
        event: Extract<EngineEvent, { type: "task-click" }>,
    ): void {
        // the toggle expands and collapses: not an edit
        const target = event.event.target as Element | null;
        if (target?.closest('[data-gantt-part="toggle"]')) return;
        this.editing.set(event.taskId);
    }

    protected onKeydown(event: KeyboardEvent): void {
        // Enter on a list cell opens its task's editor too
        const cell = (event.target as Element).closest(
            '[data-gantt-part="cell"]',
        );
        const id = cell
            ?.closest("[data-task-id]")
            ?.getAttribute("data-task-id");
        if (event.key !== "Enter" || !id) return;
        // the Enter that opens the dialog must not also press its first button
        event.preventDefault();
        this.editing.set(id);
    }
}
