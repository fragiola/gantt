# @fragiola/gantt-angular

Composable, headless Angular directives and injection functions for [`@fragiola/gantt`](https://www.npmjs.com/package/@fragiola/gantt):
an accessible Gantt chart (a task treegrid beside a virtualised timeline, dependency links, drag,
linking, zoom, reorder) that you assemble and style yourself. Standalone, signals, zoneless. No
CSS, no icons, no text.

```ts
import { Component } from "@angular/core";
import { GANTT } from "@fragiola/gantt-angular";
import { drag, GanttResizeHandleDirective } from "@fragiola/gantt-angular/drag";

@Component({
    selector: "app-plan",
    imports: [GANTT, GanttResizeHandleDirective],
    template: `
        <div ganttRoot [defaultDocument]="doc" [features]="features" aria-label="Release plan" style="height: 480px">
            <div ganttScale>
                <ng-template ganttScaleItem let-index="index">
                    <div [ganttScaleRow]="index">
                        <ng-template ganttScaleRowItem let-cell><div [ganttScaleCell]="cell"></div></ng-template>
                    </div>
                </ng-template>
            </div>
            <div ganttRows>
                <ng-template ganttRowsItem let-task>
                    <div ganttRow>
                        <div ganttCell>{{ task.id }}</div>
                        <div ganttTimelineCell>
                            <div *ganttBar><div [ganttResizeHandle]="'end'"></div></div>
                        </div>
                    </div>
                </ng-template>
            </div>
            <svg ganttLinks>
                <ng-template ganttLinksItem let-linkId><svg:path [ganttLink]="linkId" /></ng-template>
            </svg>
        </div>
    `,
})
export class Plan {
    readonly features = [drag()] as const;
    readonly doc = { version: 1, tasks: [] } as const;
}
```

Docs, examples and the API reference: [fragiola.com/gantt](https://fragiola.com/gantt).

MIT © Mauro de Souza
