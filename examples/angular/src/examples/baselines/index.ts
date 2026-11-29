import { Component } from "@angular/core";
import { createGanttModel, GANTT } from "@fragiola/gantt-angular";
import {
    baselines,
    GanttBaselineDirective,
} from "@fragiola/gantt-angular/baselines";
import { drag } from "@fragiola/gantt-angular/drag";
import { LucideChevronRight } from "@lucide/angular";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

const FEATURES = [baselines(), drag()] as const;

// Baselines (`baselines()`): a task's `baseline` is the plan it was approved with; `Baseline` draws
// it under the bar, so a slipped task shows how far it moved. Drag a bar to slip it, then "Set
// baseline" snapshots every task's current dates (`project.set-baseline`, one step).
function document() {
    const doc = launchPlan();
    return {
        ...doc,
        tasks: doc.tasks.map((one) =>
            one.type === "task"
                ? {
                      ...one,
                      baseline: { start: one.start ?? "", end: one.end ?? "" },
                  }
                : one,
        ),
    };
}

@Component({
    selector: "example-baselines",
    imports: [GANTT, GanttBaselineDirective, LucideChevronRight],
    host: { class: "contents" },
    template: `
        <div [class]="styles.page">
            <div [class]="styles.toolbar">
                <p [class]="styles.title">The plan under each bar is its baseline.</p>
                <button type="button" [class]="styles.button" (click)="setBaseline()">Set baseline</button>
            </div>
            <div [ganttRoot]="model" aria-label="Website launch against its baseline" [class]="styles.root">
                <div ganttScale [class]="styles.scale">
                    <ng-template ganttScaleItem let-index="index">
                        <div [ganttScaleRow]="index" [class]="styles.scaleRow">
                            <!-- the top scale row starts with the list's column headers; the lower rows
                                 keep the list's place, with no header of their own -->
                            @if (index === 0) {
                                <div role="columnheader" [class]="styles.listHeader">Task</div>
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
                            <div ganttTimelineCell [class]="styles.timeline" [attr.aria-label]="nameOf(task)">
                                <div *ganttBaseline [class]="styles.baseline"></div>
                                <div *ganttBar="let bar" [class]="styles.raisedBar(bar)">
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
                            id="baselines-arrow"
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
                        <svg:path [ganttLink]="linkId" [class]="styles.link" marker-end="url(#baselines-arrow)" />
                    </ng-template>
                </svg>
            </div>
        </div>
    `,
})
export default class Baselines {
    protected readonly styles = styles;
    protected readonly labelOf = labelOf;
    protected readonly nameOf = nameOf;
    protected readonly model = createGanttModel<Types, typeof FEATURES>(
        document(),
        { now, features: FEATURES },
    );

    constructor() {
        injectThemeRowHeight(this.model);
    }

    protected setBaseline(): void {
        this.model.run("project.set-baseline", {});
    }
}
