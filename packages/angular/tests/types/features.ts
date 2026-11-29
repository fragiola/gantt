// Type fixtures (checked by `pnpm typecheck`: ngc with strict templates over the tests): the root
// typed by its model, the templates' contexts typed (`let-task`, `let-bar`, `let-preview`), the
// injection functions typed by their arguments, and a feature's names compiling only with it.
import { Component, signal } from "@angular/core";
import { drag, GanttDragPreviewDirective } from "../../drag/public-api";
import {
    GanttSelectionRootDirective,
    selection,
} from "../../selection/public-api";
import {
    createGanttModel,
    GANTT,
    type GanttFeature,
    type GanttTask,
    type GanttTypes,
    injectGantt,
    injectGanttValue,
} from "../../src/public-api";

const FEATURES = [selection(), drag()] as const;

/** A registry: every task's `data` is its name. */
interface Typed extends GanttTypes {
    readonly kinds: { item: { name: string } };
}

const model = createGanttModel<Typed, typeof FEATURES>(
    { version: 1, tasks: [] },
    { features: FEATURES },
);

@Component({
    selector: "types-chart",
    imports: [GANTT, GanttSelectionRootDirective, GanttDragPreviewDirective],
    template: `
        <div [ganttRoot]="model" [(selected)]="selected" (taskClick)="clicked($event.taskId)">
            <div ganttRows>
                <ng-template ganttRowsItem [ganttRowsItemOf]="model" let-task let-row="row">
                    <div ganttRow #r="ganttRow" [attr.data-level]="r.state().level + row.level">
                        <div ganttCell>{{ task.id }} {{ task.start }} {{ named(task) }}</div>
                        <div ganttTimelineCell>
                            <div *ganttBar="let bar" [style.opacity]="bar.progress">{{ bar.inlineStart + bar.width }}</div>
                        </div>
                    </div>
                </ng-template>
            </div>
            <div *ganttDragPreview="let preview">{{ preview.preview.start }}</div>
        </div>`,
})
export class TypesChart {
    readonly model = model;
    readonly selected = signal<readonly string[]>([]);
    /** a task of the model's registry: `let-task` is typed by `[ganttRowsItemOf]` */
    named(task: GanttTask<Typed>): string {
        return task.data?.name ?? "";
    }
    clicked(taskId: string): string {
        return taskId;
    }
}

@Component({ selector: "types-inside", template: "" })
export class TypesInside {
    readonly gantt = injectGantt<never, typeof FEATURES>();
    readonly selected = injectGanttValue<
        readonly string[],
        never,
        typeof FEATURES
    >((m) => m.get("selected-task-ids"));

    select(): void {
        this.gantt.model().run("selection.set", { taskIds: ["a"] });
        // @ts-expect-error: zoom is not installed
        this.gantt.model().run("zoom.in", {});
        // @ts-expect-error: a payload of the wrong shape
        this.gantt.model().run("selection.set", { taskIds: "a" });
    }
}

const bare = createGanttModel({ version: 1, tasks: [] });
// @ts-expect-error: selection is not installed
bare.run("selection.set", { taskIds: [] });

export const feature: GanttFeature<"selection"> = FEATURES[0];
