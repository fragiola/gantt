import { Component } from "@angular/core";
import { createGanttModel, GANTT } from "@fragiola/gantt-angular";
import { criticalPath } from "@fragiola/gantt-angular/critical-path";
import { drag } from "@fragiola/gantt-angular/drag";
import { scheduling } from "@fragiola/gantt-angular/scheduling";
import { LucideChevronRight } from "@lucide/angular";
import {
    DECEMBER,
    link as linkOf,
    milestone,
    now,
    type Types,
    task,
} from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectThemeRowHeight } from "../_kit/theme";
import { Slack } from "./slack";
import * as styles from "./styles";

const FEATURES = [scheduling(), criticalPath(), drag()] as const;

// Auto-scheduling (`scheduling()`) and the critical path (`criticalPath()`): every task starts as
// soon as its links allow (with a link's `lag`), and after each command only the moved task's
// successors are rescheduled, in the same step. Drag the first task later: everything after it is
// pushed. The critical path (the tasks with no slack: delaying one delays the end) carries
// `data-critical`, drawn red; the slack column says how much the others can slip.
function document() {
    return {
        version: 1 as const,
        tasks: [
            task("spec", "Specification", "2026-12-01", "2026-12-04"),
            task("backend", "Back end", "2026-12-04", "2026-12-11"),
            task("frontend", "Front end", "2026-12-04", "2026-12-09"),
            task("content", "Content", "2026-12-04", "2026-12-07"),
            task("integrate", "Integration", "2026-12-11", "2026-12-15"),
            task("review", "Review", "2026-12-15", "2026-12-17"),
            milestone("release", "Release", "2026-12-17"),
        ],
        links: [
            linkOf("spec", "backend"),
            linkOf("spec", "frontend"),
            linkOf("spec", "content"),
            linkOf("backend", "integrate"),
            linkOf("frontend", "integrate"),
            linkOf("content", "review", "finish-to-start", { lag: 1440 }),
            linkOf("integrate", "review"),
            linkOf("review", "release"),
        ],
        settings: { range: DECEMBER, cellWidth: 40 },
    };
}

@Component({
    selector: "example-auto-scheduling",
    imports: [GANTT, LucideChevronRight, Slack],
    host: { class: "contents" },
    template: `
        <div [class]="styles.page">
            <div [ganttRoot]="model" columns="2" aria-label="Release schedule" [class]="styles.root">
                <div ganttScale [class]="styles.scale">
                    <ng-template ganttScaleItem let-index="index">
                        <div [ganttScaleRow]="index" [class]="styles.scaleRow">
                            <!-- the top scale row starts with the list's column headers; the lower rows
                                 keep the list's place, with no header of their own -->
                            @if (index === 0) {
                                <div role="columnheader" [class]="styles.listHeader">Task</div>
                                <div role="columnheader" [class]="styles.columnHeader" [style]="styles.column(1)">Dates · slack</div>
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
                                #c1="ganttCell"
                                [class]="styles.dataCell(c1.state())"
                                [style]="styles.column(1)"
                                [slack]="task.id"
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
                            id="auto-scheduling-arrow"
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
                        <svg:path [ganttLink]="linkId" #link="ganttLink" [class]="link.state() && styles.criticalLink(link.state()!)" marker-end="url(#auto-scheduling-arrow)" />
                    </ng-template>
                </svg>
            </div>
        </div>
    `,
})
export default class AutoScheduling {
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
}
