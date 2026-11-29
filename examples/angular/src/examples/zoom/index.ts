import { Component } from "@angular/core";
import { createGanttModel, GANTT } from "@fragiola/gantt-angular";
import { zoom } from "@fragiola/gantt-angular/zoom";
import {
    LucideChevronRight,
    LucideZoomIn,
    LucideZoomOut,
} from "@lucide/angular";
import { now, releasePlan, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectModelValue } from "../_kit/model";
import { injectThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

// Three levels: years over months, months over weeks, months over days; it starts on days.
const FEATURES = [zoom({ level: 2 })] as const;

const LEVELS = ["Months", "Weeks", "Days"];

// Zoom (`zoom()`): Ctrl (or Cmd) and the wheel, or a trackpad's pinch, zoom anchored at the pointer
// (the date under it stays under it); within a level the cell width steps, past its bounds the
// level changes. The buttons run `zoom.in` and `zoom.out`, which keep the view's centre; the zoom is
// model state, so an assistant can zoom without a screen.

@Component({
    selector: "example-zoom",
    imports: [GANTT, LucideChevronRight, LucideZoomIn, LucideZoomOut],
    host: { class: "contents" },
    template: `
        <div [class]="styles.page">
            <div [class]="styles.toolbar">
                <p role="status" [class]="styles.title">{{ zoomed() }}</p>
                <button
                    type="button"
                    aria-label="Zoom out"
                    [class]="styles.button"
                    [disabled]="!canOut()"
                    (click)="zoomOut()"
                >
                    <svg lucideZoomOut [class]="styles.icon"></svg>
                </button>
                <button
                    type="button"
                    aria-label="Zoom in"
                    [class]="styles.button"
                    [disabled]="!canIn()"
                    (click)="zoomIn()"
                >
                    <svg lucideZoomIn [class]="styles.icon"></svg>
                </button>
            </div>
            <div [ganttRoot]="model" aria-label="Product release plan" [class]="styles.root">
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
                            id="zoom-arrow"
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
                        <svg:path [ganttLink]="linkId" [class]="styles.link" marker-end="url(#zoom-arrow)" />
                    </ng-template>
                </svg>
            </div>
        </div>
    `,
})
export default class Zoom {
    protected readonly styles = styles;
    protected readonly labelOf = labelOf;
    protected readonly nameOf = nameOf;
    protected readonly model = createGanttModel<Types, typeof FEATURES>(
        releasePlan(),
        { now, features: FEATURES },
    );
    // the toolbar's answers, read again after every commit
    protected readonly zoomed = injectModelValue(this.model, (m) => {
        const { level, cellWidth } = m.get("zoom-level");
        return `${LEVELS[level] ?? level}, ${cellWidth} px`;
    });
    protected readonly canIn = injectModelValue(this.model, (m) =>
        m.can("zoom.in", {}),
    );
    protected readonly canOut = injectModelValue(this.model, (m) =>
        m.can("zoom.out", {}),
    );

    constructor() {
        injectThemeRowHeight(this.model);
    }

    protected zoomIn(): void {
        this.model.run("zoom.in", {});
    }

    protected zoomOut(): void {
        this.model.run("zoom.out", {});
    }
}
