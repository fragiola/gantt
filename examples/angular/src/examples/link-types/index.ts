import { Component } from "@angular/core";
import { createGanttModel, GANTT } from "@fragiola/gantt-angular";
import { LucideChevronRight } from "@lucide/angular";
import { DECEMBER, link as linkOf, now, type Types, task } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

// The four link types, a pair of tasks each. A link runs from its predecessor to its successor; its
// type says which end of each it ties: finish-to-start (the successor starts after the predecessor
// finishes), start-to-start, finish-to-finish and start-to-finish. The core routes each path as
// logical points; the app draws it (`data-link-type` styles each type its own way here).
const PAIRS = [
    ["fs", "Finish to start", "finish-to-start"],
    ["ss", "Start to start", "start-to-start"],
    ["ff", "Finish to finish", "finish-to-finish"],
    ["sf", "Start to finish", "start-to-finish"],
] as const;

function document() {
    return {
        version: 1 as const,
        tasks: PAIRS.flatMap(([id, name], i) => {
            const day = 1 + i * 4;
            const at = (d: number) => `2026-12-${String(d).padStart(2, "0")}`;
            return [
                task(`${id}-a`, `${name}: A`, at(day), at(day + 3)),
                task(`${id}-b`, `${name}: B`, at(day + 2), at(day + 5)),
            ];
        }),
        links: PAIRS.map(([id, , type]) => linkOf(`${id}-a`, `${id}-b`, type)),
        settings: { range: DECEMBER, cellWidth: 40 },
    };
}

@Component({
    selector: "example-link-types",
    imports: [GANTT, LucideChevronRight],
    host: { class: "contents" },
    template: `
        <div [class]="styles.page">
            <div [ganttRoot]="model" aria-label="The four link types" [class]="styles.root">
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
                            id="link-types-arrow"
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
                        <svg:path [ganttLink]="linkId" [class]="styles.typedLink" marker-end="url(#link-types-arrow)" />
                    </ng-template>
                </svg>
            </div>
        </div>
    `,
})
export default class LinkTypes {
    protected readonly styles = styles;
    protected readonly labelOf = labelOf;
    protected readonly nameOf = nameOf;
    protected readonly model = createGanttModel<Types>(document(), { now });

    constructor() {
        injectThemeRowHeight(this.model);
    }
}
