import { Component, computed } from "@angular/core";
import {
    createGanttModel,
    GANTT,
    injectGanttRef,
} from "@fragiola/gantt-angular";
import { reorder } from "@fragiola/gantt-angular/reorder";
import { selection } from "@fragiola/gantt-angular/selection";
import { zoom } from "@fragiola/gantt-angular/zoom";
import {
    LucideChevronRight,
    LucideChevronsDownUp,
    LucideChevronsUpDown,
    LucideIndentDecrease,
    LucideIndentIncrease,
    LucidePlus,
    LucideTrash2,
    LucideZoomIn,
    LucideZoomOut,
} from "@lucide/angular";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectModelValue } from "../_kit/model";
import { injectThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

const FEATURES = [
    selection({ mode: "single" }),
    reorder(),
    zoom({ level: 2 }),
] as const;

// A toolbar, as app code: buttons outside the chart that run commands on its model (add, delete,
// indent, outdent, expand and collapse every summary, zoom), each disabled when `model.can` says no,
// and the engine's `focus-task` to put the keyboard on a new task (a gantt ref reaches the engine
// from outside the root). The package ships no toolbar: the commands and their answers are its API.
@Component({
    selector: "example-toolbar",
    imports: [
        GANTT,
        LucideChevronRight,
        LucideChevronsDownUp,
        LucideChevronsUpDown,
        LucideIndentDecrease,
        LucideIndentIncrease,
        LucidePlus,
        LucideTrash2,
        LucideZoomIn,
        LucideZoomOut,
    ],
    host: { class: "contents" },
    template: `
        <div [class]="styles.page">
            <div role="toolbar" aria-label="Plan" [class]="styles.toolbar">
                <button type="button" [class]="styles.button" (click)="add()">
                    <svg lucidePlus [class]="styles.icon"></svg>Add task
                </button>
                <button type="button" [class]="styles.button" [disabled]="!allowed().canRemove" (click)="run('task.remove')">
                    <svg lucideTrash2 [class]="styles.icon"></svg>Delete
                </button>
                <button
                    type="button"
                    aria-label="Indent"
                    [class]="styles.button"
                    [disabled]="!allowed().canIndent"
                    (click)="run('task.indent')"
                >
                    <svg lucideIndentIncrease [class]="styles.icon"></svg>
                </button>
                <button
                    type="button"
                    aria-label="Outdent"
                    [class]="styles.button"
                    [disabled]="!allowed().canOutdent"
                    (click)="run('task.outdent')"
                >
                    <svg lucideIndentDecrease [class]="styles.icon"></svg>
                </button>
                <button type="button" aria-label="Expand all" [class]="styles.button" (click)="expandAll(true)">
                    <svg lucideChevronsUpDown [class]="styles.icon"></svg>
                </button>
                <button type="button" aria-label="Collapse all" [class]="styles.button" (click)="expandAll(false)">
                    <svg lucideChevronsDownUp [class]="styles.icon"></svg>
                </button>
                <button
                    type="button"
                    aria-label="Zoom out"
                    [class]="styles.button"
                    [disabled]="!allowed().canOut"
                    (click)="model.run('zoom.out', {})"
                >
                    <svg lucideZoomOut [class]="styles.icon"></svg>
                </button>
                <button
                    type="button"
                    aria-label="Zoom in"
                    [class]="styles.button"
                    [disabled]="!allowed().canIn"
                    (click)="model.run('zoom.in', {})"
                >
                    <svg lucideZoomIn [class]="styles.icon"></svg>
                </button>
            </div>
            <div [ganttRoot]="model" [ganttRef]="gantt" aria-label="Website launch" [class]="styles.root">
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
                            id="toolbar-arrow"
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
                        <svg:path [ganttLink]="linkId" [class]="styles.link" marker-end="url(#toolbar-arrow)" />
                    </ng-template>
                </svg>
            </div>
        </div>
    `,
})
export default class Toolbar {
    protected readonly styles = styles;
    protected readonly labelOf = labelOf;
    protected readonly nameOf = nameOf;
    protected readonly model = createGanttModel<Types, typeof FEATURES>(
        launchPlan(),
        { now, features: FEATURES },
    );
    protected readonly gantt = injectGanttRef<Types, typeof FEATURES>();

    // the toolbar's answers, each read again after every commit (a string, so it changes only when
    // one does)
    private readonly selected = injectModelValue(
        this.model,
        (m) => m.get("selected-task-ids")[0],
    );
    private readonly can = injectModelValue(this.model, (m) => {
        const taskId = m.get("selected-task-ids")[0];
        return taskId
            ? [
                  m.can("task.remove", { taskId }),
                  m.can("task.indent", { taskId }),
                  m.can("task.outdent", { taskId }),
              ].join()
            : "false,false,false";
    });
    private readonly zoomed = injectModelValue(this.model, (m) =>
        [m.can("zoom.in", {}), m.can("zoom.out", {})].join(),
    );
    protected readonly allowed = computed(() => {
        const [canRemove, canIndent, canOutdent] = this.can()
            .split(",")
            .map((v) => v === "true");
        const [canIn, canOut] = this.zoomed()
            .split(",")
            .map((v) => v === "true");
        return { canRemove, canIndent, canOutdent, canIn, canOut };
    });

    constructor() {
        injectThemeRowHeight(this.model);
    }

    protected add(): void {
        const model = this.model;
        const selected = model.get("selected-task-ids")[0];
        const after = selected
            ? model.get("task-by", { id: selected })
            : undefined;
        const parentId = after?.type === "summary" ? after.id : after?.parentId;
        const siblings = model.get(
            "children-by",
            parentId ? { taskId: parentId } : {},
        );
        const result = model.run("task.add", {
            task: {
                type: "task",
                start: "2026-12-08",
                end: "2026-12-10",
                kind: "item",
                data: { name: "New task" },
            },
            to: {
                ...(parentId ? { parentId } : {}),
                index:
                    after && after.type !== "summary"
                        ? siblings.indexOf(after.id) + 1
                        : siblings.length,
            },
        });
        if (result.ok) {
            model.run("selection.set", { taskIds: [result.value.id] });
            this.gantt.current?.engine.run("focus-task", {
                taskId: result.value.id,
            });
        }
    }

    /** Every summary expanded or collapsed: one batch. */
    protected expandAll(expanded: boolean): void {
        this.model.run("batch", {
            commands: this.model.state.tasks
                .filter((task) => task.type === "summary")
                .map((task) => ({
                    command: "task.set-expanded",
                    payload: { taskId: task.id, expanded },
                })),
        });
    }

    protected run(
        command: "task.remove" | "task.indent" | "task.outdent",
    ): void {
        const taskId = this.selected();
        if (taskId) this.model.run(command, { taskId });
    }
}
