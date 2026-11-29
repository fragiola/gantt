import {
    afterNextRender,
    Component,
    effect,
    Injector,
    inject,
    signal,
    untracked,
} from "@angular/core";
import { createGanttModel, GANTT } from "@fragiola/gantt-angular";
import { LucideChevronRight } from "@lucide/angular";
import { SEGMENTED_CONTROL } from "#/components/ui/segmented-control";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

type Mode = "both" | "list" | "chart";

const MODES: { mode: Mode; label: string }[] = [
    { mode: "both", label: "Both" },
    { mode: "list", label: "List" },
    { mode: "chart", label: "Chart" },
];

const MIN = 120;
const MAX = 480;

// Display modes and a resizer, as app code: the list only, the chart only, or both, chosen with a
// segmented control (the app hides parts by their `data-gantt-part`, so one treegrid stays one), and
// a separator of the app's that sets the list's width, a custom property, by pointer or by the
// arrow keys. The package ships no display mode and no resizer.
@Component({
    selector: "example-display-modes",
    imports: [GANTT, LucideChevronRight, SEGMENTED_CONTROL],
    host: { class: "contents" },
    template: `
        <div [class]="styles.page">
            <div [class]="styles.toolbar">
                <div kitSegmentedControl aria-label="Show" [value]="mode()" (valueChange)="setMode($event)">
                    @for (item of MODES; track item.mode) {
                        <button kitSegmentedControlItem [value]="item.mode">{{ item.label }}</button>
                    }
                </div>
            </div>
            <div [class]="styles.frame">
                <div
                    [ganttRoot]="model"
                    aria-label="Website launch"
                    [attr.data-mode]="mode()"
                    [class]="styles.chartRoot"
                    [style]="{ '--name': width() + 'px' }"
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
                                id="display-modes-arrow"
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
                            <svg:path [ganttLink]="linkId" [class]="styles.link" marker-end="url(#display-modes-arrow)" />
                        </ng-template>
                    </svg>
                </div>
                <!-- the window splitter pattern: a focusable separator -->
                @if (mode() === "both") {
                    <div
                        role="separator"
                        aria-orientation="vertical"
                        aria-label="Task list width"
                        [attr.aria-valuenow]="width()"
                        [attr.aria-valuemin]="MIN"
                        [attr.aria-valuemax]="MAX"
                        tabindex="0"
                        [class]="styles.resizer"
                        [style]="{ 'inset-inline-start': width() + 1 + 'px' }"
                        (keydown)="onKeydown($event)"
                        (pointerdown)="onPointerdown($event)"
                        (pointermove)="onPointermove($event)"
                        (pointerup)="onPointerup()"
                    ></div>
                }
            </div>
        </div>
    `,
})
export default class DisplayModes {
    protected readonly styles = styles;
    protected readonly labelOf = labelOf;
    protected readonly nameOf = nameOf;
    protected readonly MODES = MODES;
    protected readonly MIN = MIN;
    protected readonly MAX = MAX;
    protected readonly model = createGanttModel<Types>(launchPlan(), { now });
    protected readonly mode = signal<Mode>("both");
    protected readonly width = signal(240);
    private drag: { x: number; width: number } | null = null;

    constructor() {
        injectThemeRowHeight(this.model);
        // the engine measures the list's width when the chart resizes or the model commits: a new
        // list width alone is neither, so the same row height is set again (a commit, nothing
        // changes), once the DOM shows the new mode or width
        const injector = inject(Injector);
        effect(() => {
            this.mode();
            this.width();
            untracked(() =>
                afterNextRender(
                    () =>
                        this.model.run("settings.set", {
                            settings: {
                                rowHeight: this.model.get("row-height"),
                            },
                        }),
                    { injector },
                ),
            );
        });
    }

    protected setMode(value: string | null): void {
        if (value) this.mode.set(value as Mode);
    }

    private rtl(): boolean {
        return getComputedStyle(document.documentElement).direction === "rtl";
    }

    private resize(next: number): void {
        this.width.set(Math.min(MAX, Math.max(MIN, Math.round(next))));
    }

    protected onKeydown(event: KeyboardEvent): void {
        const step = event.shiftKey ? 48 : 16;
        const forward = this.rtl() ? "ArrowLeft" : "ArrowRight";
        const back = this.rtl() ? "ArrowRight" : "ArrowLeft";
        if (event.key === forward) this.resize(this.width() + step);
        else if (event.key === back) this.resize(this.width() - step);
        else if (event.key === "Home") this.resize(MIN);
        else if (event.key === "End") this.resize(MAX);
        else return;
        event.preventDefault();
    }

    protected onPointerdown(event: PointerEvent): void {
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        this.drag = { x: event.clientX, width: this.width() };
    }

    protected onPointermove(event: PointerEvent): void {
        if (!this.drag) return;
        const dx = event.clientX - this.drag.x;
        this.resize(this.drag.width + (this.rtl() ? -dx : dx));
    }

    protected onPointerup(): void {
        this.drag = null;
    }
}
