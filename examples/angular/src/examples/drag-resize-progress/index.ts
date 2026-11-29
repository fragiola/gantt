import { Component, DestroyRef, inject, signal } from "@angular/core";
import {
    createGanttModel,
    type EngineEvent,
    GANTT,
} from "@fragiola/gantt-angular";
import {
    drag,
    GanttDragPreviewDirective,
    GanttProgressHandleDirective,
    GanttResizeHandleDirective,
} from "@fragiola/gantt-angular/drag";
import { LucideChevronRight } from "@lucide/angular";
import { launchPlan, now, type Types } from "../_kit/data";
import {
    dayBefore,
    dayText,
    labelOf,
    nameOf,
    percent,
    spanText,
} from "../_kit/format";
import { injectThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";
import { TaskDates } from "./task-dates";

const FEATURES = [drag()] as const;

// Drag, resize and progress (`drag()`): drag a bar to move it, a resize handle to move one of its
// ends, the progress handle to set how much is done. While it moves the model is not changed: the
// bar, its links and its summary follow the engine's preview, `*ganttDragPreview` shows the
// candidate dates over it, and the drop runs one command. By keyboard, Space on a bar's timeline
// cell grabs it, the arrows move it a day (Shift+arrows its end, Alt+Shift+arrows its start), Enter
// drops and Escape cancels; what happened is announced through the status line.
@Component({
    selector: "example-drag-resize-progress",
    imports: [
        GANTT,
        GanttDragPreviewDirective,
        GanttProgressHandleDirective,
        GanttResizeHandleDirective,
        LucideChevronRight,
        TaskDates,
    ],
    host: { class: "contents" },
    template: `
        <div [class]="styles.page">
            <p role="status" [class]="styles.status">{{ text() }}</p>
            <div
                [ganttRoot]="model"
                columns="2"
                aria-label="Website launch"
                [class]="styles.root"
                (announce)="onAnnounce($event)"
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
                                    } @else if (task.type === "task") {
                                        <div ganttProgress [class]="styles.progress">
                                            <div ganttProgressHandle [class]="styles.progressHandle"></div>
                                        </div>
                                        <div [ganttResizeHandle]="'start'" [class]="styles.resizeHandle"></div>
                                        <div [ganttResizeHandle]="'end'" [class]="styles.resizeHandle"></div>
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
                            id="drag-resize-progress-arrow"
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
                        <svg:path [ganttLink]="linkId" [class]="styles.link" marker-end="url(#drag-resize-progress-arrow)" />
                    </ng-template>
                </svg>
                <!-- the candidate dates over the dragged bar -->
                <div *ganttDragPreview="let preview" [class]="styles.preview(preview)">
                    <span [class]="styles.previewLabel">{{
                        preview.preview.mode === "progress"
                            ? percent(preview.preview.progress)
                            : dayText(preview.preview.start) + " – " + dayText(preview.preview.end && dayBefore(preview.preview.end))
                    }}</span>
                </div>
            </div>
        </div>
    `,
})
export default class DragResizeProgress {
    protected readonly styles = styles;
    protected readonly labelOf = labelOf;
    protected readonly nameOf = nameOf;
    protected readonly percent = percent;
    protected readonly dayText = dayText;
    protected readonly dayBefore = dayBefore;
    protected readonly model = createGanttModel<Types, typeof FEATURES>(
        launchPlan(),
        { now, features: FEATURES },
    );
    /** The last change in words, for everyone (a screen reader reads a status). */
    protected readonly text = signal("");

    constructor() {
        injectThemeRowHeight(this.model);
        const model = this.model;
        inject(DestroyRef).onDestroy(
            model.subscribe((event) => {
                const { taskId } = event.payload as { taskId?: string };
                const task = model.get("task-by", { id: taskId ?? "" });
                if (!task) return;
                if (event.command === "task.set-progress")
                    this.text.set(
                        `${nameOf(task)} is ${percent(task.progress)} done.`,
                    );
                else if (
                    event.command === "task.move" ||
                    event.command === "task.resize"
                )
                    this.text.set(
                        `${nameOf(task)}: ${spanText(model.get("task-span-by", { taskId: task.id }))}`,
                    );
            }),
        );
    }

    /** The engine's announcement in words. */
    protected onAnnounce(event: Extract<EngineEvent, { type: "announce" }>) {
        const task = this.model.get("task-by", { id: event.taskId ?? "" });
        this.text.set(
            event.kind === "grab"
                ? `Grabbed ${nameOf(task)}. Arrows move it, Enter drops it, Escape cancels.`
                : event.kind === "move"
                  ? `${nameOf(task)}: ${dayText(event.start)} – ${dayText(event.end && dayBefore(event.end))}`
                  : event.kind === "cancel"
                    ? `Cancelled. ${nameOf(task)} did not move.`
                    : "",
        );
    }
}
