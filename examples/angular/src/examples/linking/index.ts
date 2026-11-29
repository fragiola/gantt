import { Component } from "@angular/core";
import { createGanttModel, GANTT } from "@fragiola/gantt-angular";
import {
    GanttLinkHandleDirective,
    GanttLinkPreviewDirective,
    linking,
} from "@fragiola/gantt-angular/linking";
import { LucideChevronRight } from "@lucide/angular";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectThemeRowHeight } from "../_kit/theme";
import { LinkList } from "./link-list";
import * as styles from "./styles";

const FEATURES = [linking()] as const;

// Linking (`linking()`): drag from a bar's start or finish handle to another bar (its handle, or its
// body, which takes the nearer end); the two ends give the link's type. `*ganttLinkPreview` draws
// the link being made, and turns red where `model.can("link.add")` refuses (a cycle, a duplicate, a
// summary). By keyboard, Enter on a bar's timeline cell starts from its finish, Up and Down pick
// the target row, Left and Right its end, Enter makes the link and Escape cancels.
function document() {
    const doc = launchPlan();
    return { ...doc, links: doc.links?.slice(2) };
}

@Component({
    selector: "example-linking",
    imports: [
        GANTT,
        GanttLinkHandleDirective,
        GanttLinkPreviewDirective,
        LinkList,
        LucideChevronRight,
    ],
    host: { class: "contents" },
    template: `
        <div [class]="styles.page">
            <p [linkList]="model" role="status" [class]="styles.status"></p>
            <div [ganttRoot]="model" aria-label="Website launch" [class]="styles.root">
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
                                    @if (task.type !== "summary") {
                                        <div [ganttLinkHandle]="'start'" [class]="styles.linkHandle"></div>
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
                            id="linking-arrow"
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
                        <svg:path [ganttLink]="linkId" [class]="styles.link" marker-end="url(#linking-arrow)" />
                    </ng-template>
                </svg>
                <!-- the link being drawn, red where it would be refused -->
                <svg:path *ganttLinkPreview="let preview" [class]="styles.linkPreview(preview)" />
            </div>
        </div>
    `,
})
export default class Linking {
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
