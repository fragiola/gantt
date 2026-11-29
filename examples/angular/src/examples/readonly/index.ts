import { Component } from "@angular/core";
import { createGanttModel, GANTT } from "@fragiola/gantt-angular";
import { drag } from "@fragiola/gantt-angular/drag";
import { LucideChevronRight } from "@lucide/angular";
import { SWITCH } from "#/components/ui/switch";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectModelValue } from "../_kit/model";
import { injectThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

const FEATURES = [drag()] as const;

// Read only: `settings.readonly` refuses every editing command (`refused`, reason `readonly`), so
// with `drag()` installed nothing moves: a press on a bar is a tap, Space grabs nothing, and
// `model.can` says no to every edit. The root and every part carry `data-readonly`; the switch sets
// the setting, a command like any other.
function document() {
    const doc = launchPlan();
    return { ...doc, settings: { ...doc.settings, readonly: true } };
}

@Component({
    selector: "example-readonly",
    imports: [GANTT, LucideChevronRight, SWITCH],
    host: { class: "contents" },
    template: `
        <div [class]="styles.page">
            <div [class]="styles.toolbar">
                <button kitSwitch aria-label="Read only" [checked]="readonly()" (checkedChange)="setReadonly($event)">
                    <span kitSwitchThumb></span>
                </button>
                <span aria-hidden="true">Read only</span>
            </div>
            <div [ganttRoot]="model" aria-label="Website launch, read only" [class]="styles.root">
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
                            id="readonly-arrow"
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
                        <svg:path [ganttLink]="linkId" [class]="styles.link" marker-end="url(#readonly-arrow)" />
                    </ng-template>
                </svg>
            </div>
        </div>
    `,
})
export default class Readonly {
    protected readonly styles = styles;
    protected readonly labelOf = labelOf;
    protected readonly nameOf = nameOf;
    protected readonly model = createGanttModel<Types, typeof FEATURES>(
        document(),
        { now, features: FEATURES },
    );
    /** The setting, shown and changed: `settings.set`. */
    protected readonly readonly = injectModelValue(this.model, (m) =>
        m.is("readonly"),
    );

    constructor() {
        injectThemeRowHeight(this.model);
    }

    protected setReadonly(checked: boolean): void {
        this.model.run("settings.set", { settings: { readonly: checked } });
    }
}
