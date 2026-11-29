import { Component, signal } from "@angular/core";
import { createGanttModel, GANTT } from "@fragiola/gantt-angular";
import { LucideChevronRight } from "@lucide/angular";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectThemeRowHeight } from "../_kit/theme";
import { LinkBar } from "./link-bar";
import { LinkPaths } from "./link-paths";
import * as styles from "./styles";

// Deleting a link, as app code: a click on a link (`(linkClick)`, a press that is not a gesture)
// selects it, and a button of the app's removes it (`link.remove`), as does Delete while it is
// selected. Each link is drawn twice: a wide transparent stroke to hit, the visible one over it.
@Component({
    selector: "example-link-delete",
    imports: [GANTT, LinkBar, LinkPaths, LucideChevronRight],
    host: { class: "contents" },
    template: `
        <div [class]="styles.page">
            <div [linkBar]="model" [linkId]="selected()" (done)="done()" [class]="styles.toolbar"></div>
            <div
                [ganttRoot]="model"
                aria-label="Website launch"
                [class]="styles.root"
                (linkClick)="selected.set($event.linkId)"
                (taskClick)="done()"
            >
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
                            id="link-delete-arrow"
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
                        <!-- a link drawn twice: a wide transparent stroke to hit, the visible line over it;
                             the link's data-* and its hit testing on the group, its d on both -->
                        <svg:g [ganttLink]="linkId" [linkPaths]="linkId" [class]="styles.linkGroup"></svg:g>
                    </ng-template>
                </svg>
            </div>
        </div>
    `,
})
export default class LinkDelete {
    protected readonly styles = styles;
    protected readonly labelOf = labelOf;
    protected readonly nameOf = nameOf;
    protected readonly model = createGanttModel<Types>(launchPlan(), { now });
    protected readonly selected = signal<string | null>(null);

    constructor() {
        injectThemeRowHeight(this.model);
    }

    protected done(): void {
        this.selected.set(null);
    }
}
