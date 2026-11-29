import { Component, computed, DestroyRef, inject, signal } from "@angular/core";
import { createGanttModel, GANTT } from "@fragiola/gantt-angular";
import { drag, GanttResizeHandleDirective } from "@fragiola/gantt-angular/drag";
import {
    GanttLinkHandleDirective,
    GanttLinkPreviewDirective,
    linking,
} from "@fragiola/gantt-angular/linking";
import { LucideChevronRight, LucideRedo2, LucideUndo2 } from "@lucide/angular";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectThemeRowHeight } from "../_kit/theme";
import { UndoManager } from "../_kit/undo";
import { TaskDates } from "./dates";
import * as styles from "./styles";

const FEATURES = [drag(), linking()] as const;

// Undo and redo, as app code (`_kit/undo.ts`): every commit that changes the tasks or the links is
// a step; undo and redo put the state back with one `batch`. A drag is one step (its drop runs one
// command). The buttons, and Ctrl+Z and Ctrl+Shift+Z (Cmd on a Mac), go back and forth.
@Component({
    selector: "example-undo",
    imports: [
        GANTT,
        GanttResizeHandleDirective,
        GanttLinkHandleDirective,
        GanttLinkPreviewDirective,
        LucideChevronRight,
        LucideRedo2,
        LucideUndo2,
        TaskDates,
    ],
    host: { class: "contents", "(window:keydown)": "onKey($event)" },
    template: `
        <div [class]="styles.page">
            <div [class]="styles.toolbar">
                <p role="status" [class]="styles.title">{{ last() ? "Last step: " + last()!.command : "Drag, resize or link a task." }}</p>
                <button type="button" [class]="styles.button" [disabled]="!history().canUndo" (click)="undo.undo()">
                    <svg lucideUndo2 [class]="styles.icon"></svg>Undo</button>
                <button type="button" [class]="styles.button" [disabled]="!history().canRedo" (click)="undo.redo()">
                    <svg lucideRedo2 [class]="styles.icon"></svg>Redo</button>
            </div>
            <div [ganttRoot]="model" columns="2" aria-label="Website launch" [class]="styles.root">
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
                                        <div [ganttResizeHandle]="'end'" [class]="styles.resizeHandle"></div>
                                        <div [ganttLinkHandle]="'finish'" [class]="styles.linkHandle"></div>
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
                            id="undo-arrow"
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
                        <svg:path [ganttLink]="linkId" [class]="styles.link" marker-end="url(#undo-arrow)" />
                    </ng-template>
                </svg>
                <svg:path *ganttLinkPreview [class]="styles.link" />
            </div>
        </div>
    `,
})
export default class Undo {
    protected readonly styles = styles;
    protected readonly labelOf = labelOf;
    protected readonly nameOf = nameOf;
    protected readonly model = createGanttModel<Types, typeof FEATURES>(
        launchPlan(),
        { now, features: FEATURES },
    );
    protected readonly undo = new UndoManager(this.model);
    // the history, kept in step with the manager's snapshot
    protected readonly history = signal(this.undo.getSnapshot());
    protected readonly last = computed(() => this.history().undoSteps.at(-1));

    constructor() {
        injectThemeRowHeight(this.model);
        const stop = this.undo.subscribe(() =>
            this.history.set(this.undo.getSnapshot()),
        );
        inject(DestroyRef).onDestroy(() => {
            stop();
            this.undo.dispose();
        });
    }

    protected onKey(event: KeyboardEvent): void {
        if (
            !(event.ctrlKey || event.metaKey) ||
            event.key.toLowerCase() !== "z"
        )
            return;
        event.preventDefault();
        if (event.shiftKey) this.undo.redo();
        else this.undo.undo();
    }
}
