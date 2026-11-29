import { Component } from "@angular/core";
import { createGanttModel, GANTT } from "@fragiola/gantt-angular";
import { LucideChevronRight } from "@lucide/angular";
import { now, releasePlan, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";
import { TaskSpan } from "./task-span";

// A project plan: a task list of three columns (the name, the start, the length) beside the
// timeline, in one treegrid. `columns="3"` tells the root how many list cells a row has, so the
// timeline cell is the fourth column and the arrow keys walk them all: Right and Left along a row,
// Up and Down between rows, Home and End to its ends, Right and Left on a summary to expand and
// collapse it. The columns after the name are sticky too, each after the ones before it.
@Component({
    selector: "example-project-plan",
    imports: [GANTT, LucideChevronRight, TaskSpan],
    host: { class: "contents" },
    template: `
        <div [class]="styles.page">
            <div [ganttRoot]="model" columns="3" aria-label="Product release plan" [class]="styles.root">
                <div ganttScale [class]="styles.scale">
                    <ng-template ganttScaleItem let-index="index">
                        <div [ganttScaleRow]="index" [class]="styles.scaleRow">
                            <!-- the top scale row starts with the list's column headers; the lower rows
                                 keep the list's place, with no header of their own -->
                            @if (index === 0) {
                                <div role="columnheader" [class]="styles.listHeader">Task</div>
                                <div role="columnheader" [class]="styles.columnHeader" [style]="styles.column(1)">Start</div>
                                <div role="columnheader" [class]="styles.columnHeader" [style]="styles.column(2)">Length</div>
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
                                #start="ganttCell"
                                [class]="styles.dataCell(start.state())"
                                [style]="styles.column(1)"
                                [taskSpan]="task.id"
                                part="start"
                            ></div>
                            <div
                                [ganttCell]="2"
                                #length="ganttCell"
                                [class]="styles.dataCell(length.state())"
                                [style]="styles.column(2)"
                                [taskSpan]="task.id"
                                part="length"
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
                            id="project-plan-arrow"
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
                        <svg:path [ganttLink]="linkId" [class]="styles.link" marker-end="url(#project-plan-arrow)" />
                    </ng-template>
                </svg>
            </div>
        </div>
    `,
})
export default class ProjectPlan {
    protected readonly styles = styles;
    protected readonly labelOf = labelOf;
    protected readonly nameOf = nameOf;
    protected readonly model = createGanttModel<Types>(releasePlan(), { now });

    constructor() {
        injectThemeRowHeight(this.model);
    }
}
