import { Component } from "@angular/core";
import { createGanttModel, GANTT } from "@fragiola/gantt-angular";
import {
    GanttDropIndicatorDirective,
    reorder,
} from "@fragiola/gantt-angular/reorder";
import { LucideChevronRight, LucideGripVertical } from "@lucide/angular";
import {
    DECEMBER,
    link as linkOf,
    now,
    summary,
    type Types,
    task,
} from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

const FEATURES = [reorder()] as const;

// Reorder and indent (`reorder()`): drag a row by its list cell to another place
// (`*ganttDropIndicator` shows where: before, after, or inside a summary), or, on a focused row,
// Alt+Up and Alt+Down move it among its siblings, Alt+Right indents it under the summary before it
// and Alt+Left outdents it. The whole branch moves, and a move into its own descendants is refused.
// The list and the timeline are one row each, so they never drift apart.
function document() {
    return {
        version: 1 as const,
        tasks: [
            summary("backlog", "Backlog"),
            task("audit", "Audit", "2026-12-01", "2026-12-03", {
                parentId: "backlog",
            }),
            task("specs", "Write specs", "2026-12-03", "2026-12-07", {
                parentId: "backlog",
            }),
            summary("sprint", "Sprint 1"),
            task("login", "Login page", "2026-12-07", "2026-12-10", {
                parentId: "sprint",
            }),
            task("search", "Search", "2026-12-08", "2026-12-12", {
                parentId: "sprint",
            }),
            task("billing", "Billing", "2026-12-10", "2026-12-15"),
            task("reports", "Reports", "2026-12-14", "2026-12-18"),
            task("polish", "Polish", "2026-12-17", "2026-12-21"),
        ],
        links: [linkOf("specs", "login"), linkOf("billing", "reports")],
        settings: { range: DECEMBER, cellWidth: 40 },
    };
}

@Component({
    selector: "example-reorder-and-indent",
    imports: [
        GANTT,
        GanttDropIndicatorDirective,
        LucideChevronRight,
        LucideGripVertical,
    ],
    host: { class: "contents" },
    template: `
        <div [class]="styles.page">
            <p [class]="styles.status">Drag a row by its name, or press Alt with the arrows on a focused row.</p>
            <div [ganttRoot]="model" aria-label="Team backlog" [class]="styles.root">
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
                                <svg lucideGripVertical aria-hidden="true" [class]="styles.grip"></svg>
                                <span ganttToggle [class]="styles.toggle"><svg lucideChevronRight></svg></span>
                                <span [class]="styles.name">{{ nameOf(task) }}</span>
                            </div>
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
                            id="reorder-and-indent-arrow"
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
                        <svg:path [ganttLink]="linkId" [class]="styles.link" marker-end="url(#reorder-and-indent-arrow)" />
                    </ng-template>
                </svg>
                <!-- where a dragged row would land -->
                <div *ganttDropIndicator="let drop" [class]="styles.dropIndicator(drop)"></div>
            </div>
        </div>
    `,
})
export default class ReorderAndIndent {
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
