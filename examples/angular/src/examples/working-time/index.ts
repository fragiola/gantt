import { Component } from "@angular/core";
import { createGanttModel, GANTT } from "@fragiola/gantt-angular";
import { drag } from "@fragiola/gantt-angular/drag";
import { workingTime } from "@fragiola/gantt-angular/working-time";
import { LucideChevronRight } from "@lucide/angular";
import { link as linkOf, milestone, now, type Types, task } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";
import { Working } from "./working";

const FEATURES = [workingTime(), drag()] as const;

// Working time (`workingTime()`): Monday to Friday, with the Christmas and New Year holidays as
// exceptions. Durations count working days: a task moved by a drag keeps its working length (its end
// skips the weekend), a moved start lands on a working day, and a resize snaps to working
// boundaries. Non-working scale cells carry `data-non-working`, which the theme shades.
function document() {
    return {
        version: 1 as const,
        tasks: [
            task("survey", "Site survey", "2026-12-14", "2026-12-17"),
            task("permits", "Permits", "2026-12-17", "2026-12-23"),
            task("foundation", "Foundation", "2026-12-28", "2027-01-05"),
            task("frame", "Framing", "2027-01-05", "2027-01-12"),
            milestone("handover", "Handover", "2027-01-12"),
        ],
        links: [
            linkOf("survey", "permits"),
            linkOf("permits", "foundation"),
            linkOf("foundation", "frame"),
            linkOf("frame", "handover"),
        ],
        settings: {
            range: { start: "2026-12-13", end: "2027-01-17" },
            cellWidth: 36,
            workingTime: {
                weekdays: [1, 2, 3, 4, 5],
                exceptions: [
                    { date: "2026-12-24", working: false },
                    { date: "2026-12-25", working: false },
                    { date: "2027-01-01", working: false },
                ],
            },
        },
    };
}

@Component({
    selector: "example-working-time",
    imports: [GANTT, LucideChevronRight, Working],
    host: { class: "contents" },
    template: `
        <div [class]="styles.page">
            <div [ganttRoot]="model" columns="2" aria-label="Construction schedule" [class]="styles.root">
                <div ganttScale [class]="styles.scale">
                    <ng-template ganttScaleItem let-index="index">
                        <div [ganttScaleRow]="index" [class]="styles.scaleRow">
                            <!-- the top scale row starts with the list's column headers; the lower rows
                                 keep the list's place, with no header of their own -->
                            @if (index === 0) {
                                <div role="columnheader" [class]="styles.listHeader">Task</div>
                                <div role="columnheader" [class]="styles.columnHeader" [style]="styles.column(1)">Working days</div>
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
                                [working]="task.id"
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
                            id="working-time-arrow"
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
                        <svg:path [ganttLink]="linkId" [class]="styles.link" marker-end="url(#working-time-arrow)" />
                    </ng-template>
                </svg>
            </div>
        </div>
    `,
})
export default class WorkingTime {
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
