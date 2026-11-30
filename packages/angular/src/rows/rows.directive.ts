// `[ganttRows]` (D11): the rows' layer, as tall as every visible row, rendering only the rows in
// the engine's window (overscan included, the focused row pinned). Its template is rendered once
// per row, in a root view of its own keyed by the task id (`SlotViews`), whose injector gives the
// row to the parts inside; a view renders again only when its row's layout, its index or its task
// changed: one `task.update` renders that row alone, a scroll frame only the rows entering the
// window.
import {
    computed,
    Directive,
    type DoCheck,
    Injector,
    input,
    type Signal,
} from "@angular/core";
import type {
    AnyTypes,
    GanttState,
    GanttTask,
    GanttTypes,
    Row as LayoutRow,
} from "@fragiola/gantt";
import {
    bindPart,
    GANTT_ROW,
    ganttChanges,
    ganttValue,
    injectGanttContext,
    injectHost,
    onDestroy,
    px,
    type SlotViews,
} from "@fragiola/gantt-angular/internal";
import { bindCollection, injectParent } from "../utils/collection";

export interface RowsState {
    /** the visible rows' count (every row whose ancestors are expanded) */
    rowCount: number;
}

/**
 * The rows' layer (`role="rowgroup"`): `<div ganttRows>` with `<ng-template ganttRowsItem let-task>`
 * inside, which renders one `[ganttRow]` per visible row. `#rows="ganttRows"` gives its `state()`.
 */
@Directive({ selector: "[ganttRows]", exportAs: "ganttRows" })
export class GanttRowsDirective {
    private readonly context = injectGanttContext("[ganttRows]");
    private readonly size = ganttValue(
        this.context,
        () => {
            const model = this.context.model();
            return [model.get("rows").length, model.get("row-height")] as const;
        },
        "model",
    );
    /** @internal the window's rows */
    readonly visible = ganttValue(
        this.context,
        () => this.context.engine().get("visible-rows"),
        "window",
    );

    /** what it shows */
    readonly state: Signal<RowsState> = computed(() => ({
        rowCount: this.size()[0],
    }));

    constructor() {
        const host = injectHost();
        this.context.setLayer("rows", host);
        onDestroy(() => this.context.setLayer("rows", null));
        bindPart(
            host,
            () => ({ "data-gantt-part": "rows", role: "rowgroup" }),
            () => {
                const [count, height] = this.size();
                return { position: "relative", blockSize: px(count * height) };
            },
        );
    }
}

/** The context of the `ganttRowsItem` template: the row's task (`let-task`), its layout row and index. */
export interface RowsItemContext<T extends GanttTypes = AnyTypes> {
    $implicit: GanttTask<T>;
    task: GanttTask<T>;
    row: LayoutRow;
    index: number;
}

/**
 * The rows (React's children function of `Gantt.Rows`): `<ng-template ganttRowsItem let-task
 * let-row="row">` inside the `[ganttRows]`, rendered once per visible row (a `[ganttRow]`, its
 * cells and its timeline cell inside). `[ganttRowsItemOf]="model"` types `task` by the model's
 * registry (React's `<Gantt.Rows<Types>>`): a template cannot infer it through injection.
 */
@Directive({ selector: "ng-template[ganttRowsItem]" })
export class GanttRowsItemDirective<T extends GanttTypes = AnyTypes>
    implements DoCheck
{
    static ngTemplateContextGuard<T extends GanttTypes>(
        _directive: GanttRowsItemDirective<T>,
        _context: unknown,
    ): _context is RowsItemContext<T> {
        return true;
    }

    /** the root's model, for the template's types only (`task` a task of its registry) */
    readonly ganttRowsItemOf = input<
        { readonly state: GanttState<T> } | undefined
    >(undefined);

    private readonly context = injectGanttContext("ganttRowsItem");
    private readonly rows = injectParent(
        GanttRowsDirective,
        "ganttRowsItem",
        "[ganttRows]",
    );
    // a row's task is read here, once per row and change: the view whose task changed (its
    // context's field) is the one that renders again
    private readonly changes = ganttChanges(this.context, "window");
    private readonly views: SlotViews<RowsItemContext> = bindCollection(
        () => {
            this.changes();
            const model = this.context.model();
            const items = [];
            for (const { row, index } of this.rows.visible()) {
                const task = model.get("task-by", { id: row.taskId });
                if (!task) continue;
                items.push({
                    key: row.taskId,
                    context: { $implicit: task, task, row, index },
                });
            }
            return items;
        },
        (fields, parent) =>
            Injector.create({
                parent,
                providers: [
                    {
                        provide: GANTT_ROW,
                        useValue: {
                            row: fields.field("row"),
                            index: fields.field("index"),
                            task: fields.field("task"),
                        },
                    },
                ],
            }),
    );

    ngDoCheck(): void {
        this.views.markForCheck();
    }
}
