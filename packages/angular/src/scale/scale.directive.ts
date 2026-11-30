// `[ganttScale]`, `[ganttScaleRow]` and `[ganttScaleCell]` (D10, D12): the time scale, the
// treegrid's header rows, sticky at the block start. Each scale row renders only the cells in the
// engine's window (an upper row's first one starts before it); a cell is the same object from one
// window to the next, so a scroll frame renders only the views of the cells entering it.
import {
    computed,
    Directive,
    type DoCheck,
    input,
    type Signal,
} from "@angular/core";
import type { ScaleCell, ScaleRow } from "@fragiola/gantt";
import {
    beforeInputs,
    bindPart,
    flagsOf,
    ganttValue,
    injectGanttContext,
    injectHost,
    px,
    type SlotViews,
} from "@fragiola/gantt-angular/internal";
import { bindCollection, injectParent } from "../utils/collection";

export interface ScaleState {
    /** the scale rows' count */
    rowCount: number;
}

/**
 * The scale header (`role="rowgroup"`), sticky at the block start, above the rows: `<div
 * ganttScale>` with `<ng-template ganttScaleItem let-index="index">` inside, which renders one
 * `[ganttScaleRow]` per scale row. `#scale="ganttScale"` gives its `state()`.
 */
@Directive({ selector: "[ganttScale]", exportAs: "ganttScale" })
export class GanttScaleDirective {
    private readonly context = injectGanttContext("[ganttScale]");
    /** @internal the scale rows */
    readonly scales: Signal<readonly ScaleRow[]> = ganttValue(
        this.context,
        () => this.context.model().get("scales"),
        "model",
    );
    /** what it shows */
    readonly state: Signal<ScaleState> = computed(() => ({
        rowCount: this.scales().length,
    }));

    constructor() {
        bindPart(
            injectHost(),
            () => ({ "data-gantt-part": "scale", role: "rowgroup" }),
            () => ({
                position: "sticky",
                insetBlockStart: "0px",
                zIndex: 2,
                inlineSize: "max-content",
                minInlineSize: "100%",
            }),
        );
    }
}

/** The context of the `ganttScaleItem` template: the scale row (`let-unit`) and its index. */
export interface ScaleItemContext {
    $implicit: ScaleRow;
    unit: ScaleRow;
    index: number;
}

/**
 * The scale's rows (React's children function of `Gantt.Scale`): `<ng-template ganttScaleItem
 * let-index="index">` inside the `[ganttScale]`, rendered once per scale row, top first.
 */
@Directive({ selector: "ng-template[ganttScaleItem]" })
export class GanttScaleItemDirective implements DoCheck {
    static ngTemplateContextGuard(
        _directive: GanttScaleItemDirective,
        _context: unknown,
    ): _context is ScaleItemContext {
        return true;
    }

    private readonly scale = injectParent(
        GanttScaleDirective,
        "ganttScaleItem",
        "[ganttScale]",
    );
    private readonly views: SlotViews<ScaleItemContext> = bindCollection(() =>
        this.scale.scales().map((unit, index) => ({
            key: String(index),
            context: { $implicit: unit, unit, index },
        })),
    );

    /** its views are checked whenever the template it is in is (as embedded views are) */
    ngDoCheck(): void {
        this.views.markForCheck();
    }
}

export interface ScaleRowState {
    /** its place, 0 the top row */
    index: number;
    unit: string;
    step: number;
}

/**
 * A row of the scale (`role="row"`): `<div [ganttScaleRow]="index">`, as wide as the list and the
 * axis. Your list's header cells go first in it, then `<ng-template ganttScaleRowItem let-cell>`
 * renders one `[ganttScaleCell]` per visible cell. `#row="ganttScaleRow"` gives its `state()`.
 */
@Directive({ selector: "[ganttScaleRow]", exportAs: "ganttScaleRow" })
export class GanttScaleRowDirective {
    /** its place among the scale rows (the `index` of `ganttScaleItem`) */
    readonly ganttScaleRow = input.required<number>();

    private readonly context = injectGanttContext("[ganttScaleRow]");
    private readonly index = computed(() =>
        beforeInputs(undefined, this.ganttScaleRow),
    );
    /** @internal the visible cells of this row */
    readonly cells: Signal<readonly ScaleCell[]> = ganttValue(
        this.context,
        () => {
            const index = this.index();
            return index === undefined
                ? []
                : (this.context.engine().get("visible-cells")[index] ?? []);
        },
        "window",
    );
    private readonly row = ganttValue(
        this.context,
        () => {
            const index = this.index() ?? 0;
            const unit = this.context.model().get("scales")[index];
            return [
                unit?.unit ?? "",
                unit?.step ?? 1,
                this.context.engine().get("viewport").list +
                    this.context.model().get("axis").width,
            ] as const;
        },
        "layout",
    );

    /** what it shows (`undefined` until its input is set) */
    readonly state: Signal<ScaleRowState | undefined> = computed(() => {
        const index = this.index();
        if (index === undefined) return undefined;
        const [unit, step] = this.row();
        return { index, unit, step };
    });

    constructor() {
        bindPart(
            injectHost(),
            () => {
                const index = this.index();
                if (index === undefined) return {};
                return {
                    "data-gantt-part": "scale-row",
                    "data-unit": this.row()[0],
                    role: "row",
                    "aria-rowindex": String(index + 1),
                };
            },
            () => ({ position: "relative", inlineSize: px(this.row()[2]) }),
        );
    }
}

/** The context of the `ganttScaleRowItem` template: the cell (`let-cell`). */
export interface ScaleRowItemContext {
    $implicit: ScaleCell;
    cell: ScaleCell;
}

/**
 * A scale row's cells (React's children function of `Gantt.ScaleRow`): `<ng-template
 * ganttScaleRowItem let-cell>` inside the `[ganttScaleRow]`, rendered once per visible cell. A
 * cell's view renders again only when its cell changes.
 */
@Directive({ selector: "ng-template[ganttScaleRowItem]" })
export class GanttScaleRowItemDirective implements DoCheck {
    static ngTemplateContextGuard(
        _directive: GanttScaleRowItemDirective,
        _context: unknown,
    ): _context is ScaleRowItemContext {
        return true;
    }

    private readonly row = injectParent(
        GanttScaleRowDirective,
        "ganttScaleRowItem",
        "[ganttScaleRow]",
    );
    private readonly views: SlotViews<ScaleRowItemContext> = bindCollection(
        () =>
            this.row.cells().map((cell) => ({
                key: String(cell.start),
                context: { $implicit: cell, cell },
            })),
    );

    ngDoCheck(): void {
        this.views.markForCheck();
    }
}

export interface ScaleCellState {
    cell: ScaleCell;
    today?: boolean;
    nonWorking?: boolean;
}

/**
 * A cell of a scale row (`role="columnheader"`), over its span of the axis: `<div
 * [ganttScaleCell]="cell">`. Format its label from `cell.parts` (`Intl` parts) yourself.
 * `#cell="ganttScaleCell"` gives its `state()`.
 */
@Directive({ selector: "[ganttScaleCell]", exportAs: "ganttScaleCell" })
export class GanttScaleCellDirective {
    /** the cell (`let-cell` of `ganttScaleRowItem`) */
    readonly ganttScaleCell = input.required<ScaleCell>();

    private readonly context = injectGanttContext("[ganttScaleCell]");
    private readonly cell = computed(() =>
        beforeInputs(undefined, this.ganttScaleCell),
    );
    private readonly attributes = ganttValue(
        this.context,
        () => {
            const cell = this.cell();
            if (!cell) return undefined;
            const { start, end, unit } = cell;
            return this.context
                .model()
                .get("cell-attributes-by", { start, end, unit });
        },
        "model",
    );
    private readonly list = ganttValue(
        this.context,
        () => this.context.engine().get("viewport").list,
        "layout",
    );

    /** what it shows (`undefined` until its input is set) */
    readonly state: Signal<ScaleCellState | undefined> = computed(() => {
        const cell = this.cell();
        return cell ? { cell, ...flagsOf(this.attributes()) } : undefined;
    });

    constructor() {
        bindPart(
            injectHost(),
            () =>
                this.cell()
                    ? { ...this.attributes(), role: "columnheader" }
                    : {},
            () => {
                const cell = this.cell();
                if (!cell) return undefined;
                return {
                    position: "absolute",
                    insetBlock: "0px",
                    insetInlineStart: px(this.list() + cell.inlineStart),
                    inlineSize: px(cell.width),
                };
            },
        );
    }
}
