import { Component } from "@angular/core";
import { createGanttModel, GANTT } from "@fragiola/gantt-angular";
import { LucideChevronRight } from "@lucide/angular";
import { largeProject, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectModelValue } from "../_kit/model";
import { injectThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

// A large project: 10 000 tasks and 10 000 links, built in code. The engine renders only the rows
// in its window (and a few beyond each edge), the scale cells in view and the links whose rows meet
// it (an interval index culls the others): a scroll renders only the rows entering the window, so
// the DOM stays the size of the viewport. Collapse a phase while scrolled: the scroll position
// stays. Its classes are `[attr.class]`: a chart of this size makes a row's elements on every
// scroll step, and `[attr.class]` writes each class string once where `[class]` adds its classes
// one by one (no part sets a class, so nothing is merged).
@Component({
    selector: "example-large-project",
    imports: [GANTT, LucideChevronRight],
    host: { class: "contents" },
    template: `
        <div [attr.class]="styles.page">
            <p role="status" [attr.class]="styles.status">{{ counts() }}</p>
            <div [ganttRoot]="model" aria-label="Large project" [attr.class]="styles.root">
                <div ganttScale [attr.class]="styles.scale">
                    <ng-template ganttScaleItem let-index="index">
                        <div [ganttScaleRow]="index" [attr.class]="styles.scaleRow">
                            <!-- the top scale row starts with the list's column headers; the lower rows
                                 keep the list's place, with no header of their own -->
                            @if (index === 0) {
                                <div role="columnheader" [attr.class]="styles.listHeader">Task</div>
                            } @else {
                                <div aria-hidden="true" [attr.class]="styles.listSpacer"></div>
                            }
                            <ng-template ganttScaleRowItem let-cell>
                                <div
                                    [ganttScaleCell]="cell"
                                    #scaleCell="ganttScaleCell"
                                    [attr.class]="scaleCell.state() && styles.scaleCell(scaleCell.state()!)"
                                >{{ labelOf(cell) }}</div>
                            </ng-template>
                        </div>
                    </ng-template>
                </div>
                <div ganttRows>
                    <ng-template ganttRowsItem [ganttRowsItemOf]="model" let-task>
                        <div ganttRow #row="ganttRow" [attr.class]="styles.row(row.state())">
                            <div
                                ganttCell
                                #cell="ganttCell"
                                [attr.class]="styles.nameCell(cell.state())"
                                [style]="styles.indent(cell.state())"
                            >
                                <span ganttToggle [attr.class]="styles.toggle"><svg lucideChevronRight></svg></span>
                                <span [attr.class]="styles.name">{{ nameOf(task) }}</span>
                            </div>
                            <div ganttTimelineCell [attr.class]="styles.timeline" [attr.aria-label]="nameOf(task)">
                                <div *ganttBar="let bar" [attr.class]="styles.bar(bar)">
                                    @if (task.type === "milestone") {
                                        <span [attr.class]="styles.diamond"></span>
                                    } @else {
                                        <div ganttProgress [attr.class]="styles.progress"></div>
                                    }
                                </div>
                            </div>
                        </div>
                    </ng-template>
                </div>
                <!-- the links' layer (aria-hidden), with the arrow its links end in -->
                <svg ganttLinks [attr.class]="styles.links">
                    <defs>
                        <marker
                            id="large-project-arrow"
                            viewBox="0 0 8 8"
                            refX="7"
                            refY="4"
                            markerWidth="5"
                            markerHeight="5"
                            orient="auto-start-reverse"
                        >
                            <path d="M0 0L8 4L0 8z" [attr.class]="styles.arrow" />
                        </marker>
                    </defs>
                    <ng-template ganttLinksItem let-linkId>
                        <svg:path *ganttLink="linkId" [attr.class]="styles.link" marker-end="url(#large-project-arrow)" />
                    </ng-template>
                </svg>
            </div>
        </div>
    `,
})
export default class LargeProject {
    protected readonly styles = styles;
    protected readonly labelOf = labelOf;
    protected readonly nameOf = nameOf;
    protected readonly model = createGanttModel<Types>(largeProject(), { now });
    /** The counts, read again after every commit. */
    protected readonly counts = injectModelValue(
        this.model,
        (m) =>
            `${m.state.tasks.length.toLocaleString("en-US")} tasks, ${m.state.links.length.toLocaleString("en-US")} links, ${m.get("rows").length.toLocaleString("en-US")} rows shown`,
    );

    constructor() {
        injectThemeRowHeight(this.model);
    }
}
