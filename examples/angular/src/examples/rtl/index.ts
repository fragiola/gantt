import { Component } from "@angular/core";
import { createGanttModel, GANTT } from "@fragiola/gantt-angular";
import { drag } from "@fragiola/gantt-angular/drag";
import { LucideChevronRight } from "@lucide/angular";
import {
    DECEMBER,
    link as linkOf,
    milestone,
    now,
    summary,
    type Types,
    task,
} from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

const FEATURES = [drag()] as const;

// Right to left: the page is `dir="rtl"`, so time runs from the right (a Gantt's time axis is
// reading order). Bars and cells use logical properties (`inset-inline-start`), the list sticks to
// the inline start (the right), the links' layer is mirrored by the engine, and a grabbed bar's
// arrow keys follow the reading order: Left moves it later. The scale's labels are Arabic `Intl`
// parts (`settings.locale`).
function document() {
    return {
        version: 1 as const,
        tasks: [
            summary("plan", "التخطيط"),
            task("design", "التصميم", "2026-12-01", "2026-12-04", {
                parentId: "plan",
                progress: 1,
            }),
            task("content", "المحتوى", "2026-12-03", "2026-12-08", {
                parentId: "plan",
                progress: 0.5,
            }),
            task("build", "البناء", "2026-12-08", "2026-12-12", {
                progress: 0.2,
            }),
            milestone("launch", "الإطلاق", "2026-12-14"),
        ],
        links: [
            linkOf("design", "content", "start-to-start"),
            linkOf("content", "build"),
            linkOf("build", "launch"),
        ],
        settings: { range: DECEMBER, cellWidth: 40, locale: "ar-EG" },
    };
}

@Component({
    selector: "example-rtl",
    imports: [GANTT, LucideChevronRight],
    host: { class: "contents" },
    template: `
        <div dir="rtl" lang="ar" [class]="styles.page">
            <div [ganttRoot]="model" aria-label="خطة الإطلاق" [class]="styles.root">
                <div ganttScale [class]="styles.scale">
                    <ng-template ganttScaleItem let-index="index">
                        <div [ganttScaleRow]="index" [class]="styles.scaleRow">
                            <!-- the top scale row starts with the list's column headers; the lower rows
                                 keep the list's place, with no header of their own -->
                            @if (index === 0) {
                                <div role="columnheader" [class]="styles.listHeader">المهمة</div>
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
                            id="rtl-arrow"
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
                        <svg:path [ganttLink]="linkId" [class]="styles.link" marker-end="url(#rtl-arrow)" />
                    </ng-template>
                </svg>
            </div>
        </div>
    `,
})
export default class Rtl {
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
