import { Component, signal } from "@angular/core";
import {
    createGanttModel,
    GANTT,
    type GanttModel,
} from "@fragiola/gantt-angular";
import { LucideChevronRight } from "@lucide/angular";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { injectThemeRowHeight } from "../_kit/theme";
import { type MenuAt, type MenuItem, TaskMenu } from "./menu";
import * as styles from "./styles";

/** The menu's actions for a model, each a list of commands. */
function itemsOf(model: GanttModel<Types>): readonly MenuItem[] {
    const placeAfter = (taskId: string) => {
        const parentId = model.get("task-by", { id: taskId })?.parentId;
        const siblings = model.get(
            "children-by",
            parentId === undefined ? {} : { taskId: parentId },
        );
        return {
            ...(parentId === undefined ? {} : { parentId }),
            index: siblings.indexOf(taskId) + 1,
        };
    };
    return [
        {
            label: "Add task below",
            commands: (taskId) => [
                {
                    command: "task.add",
                    payload: {
                        task: {
                            type: "task",
                            start: "2026-12-08",
                            end: "2026-12-10",
                            kind: "item",
                            data: { name: "New task" },
                        },
                        to: placeAfter(taskId),
                    },
                },
            ],
        },
        {
            label: "Mark complete",
            commands: (taskId) => [
                {
                    command: "task.set-progress",
                    payload: { taskId, progress: 1 },
                },
            ],
        },
        {
            label: "Delete task",
            commands: (taskId) => [
                { command: "task.remove", payload: { taskId } },
            ],
        },
    ];
}

// A context menu, as app code: a right click on a task's row (or Shift+F10, or the menu key, on a
// focused cell) opens the app's menu of actions for it, each run through the model and disabled
// where the model would refuse it. The package ships no menu: its commands and `model.can` are
// what a menu is made of.
@Component({
    selector: "example-context-menu",
    imports: [GANTT, LucideChevronRight, TaskMenu],
    host: { class: "contents" },
    template: `
        <div [class]="styles.page">
            <p [class]="styles.status">Right-click a task, or press Shift+F10 on a focused cell.</p>
            <div
                [ganttRoot]="model"
                aria-label="Website launch"
                [class]="styles.root"
                (contextmenu)="onContextmenu($event)"
                (keydown)="onKeydown($event)"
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
                            id="context-menu-arrow"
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
                        <svg:path [ganttLink]="linkId" [class]="styles.link" marker-end="url(#context-menu-arrow)" />
                    </ng-template>
                </svg>
            </div>
            <task-menu [model]="model" [at]="at()" [items]="items" (closed)="close()" />
        </div>
    `,
})
export default class ContextMenu {
    protected readonly styles = styles;
    protected readonly labelOf = labelOf;
    protected readonly nameOf = nameOf;
    protected readonly model = createGanttModel<Types>(launchPlan(), { now });
    protected readonly items = itemsOf(this.model);
    protected readonly at = signal<MenuAt | null>(null);

    constructor() {
        injectThemeRowHeight(this.model);
    }

    protected close(): void {
        this.at.set(null);
    }

    private open(target: EventTarget | null, x: number, y: number): boolean {
        const element = target as HTMLElement | null;
        const taskId = element
            ?.closest("[data-task-id]")
            ?.getAttribute("data-task-id");
        if (!taskId) return false;
        this.at.set({
            taskId,
            x,
            y,
            from: element?.closest<HTMLElement>("[tabindex]") ?? null,
        });
        return true;
    }

    protected onContextmenu(event: MouseEvent): void {
        if (this.open(event.target, event.clientX, event.clientY))
            event.preventDefault();
    }

    protected onKeydown(event: KeyboardEvent): void {
        if (
            event.key !== "ContextMenu" &&
            !(event.shiftKey && event.key === "F10")
        )
            return;
        const box = (event.target as HTMLElement).getBoundingClientRect();
        if (this.open(event.target, box.left + 16, box.bottom))
            event.preventDefault();
    }
}
