// The engine's types (D11, D12, D14): its events, the kit it lends a feature's engine part, and what
// that part contributes (keys at named hook points, presses returning gesture objects, taps, the
// wheel, view state, attributes).
import type { GanttTypes } from "../document/types";
import type { Attributes, TimeOps } from "../features/define-feature";
import type { GanttModel } from "../model/types";
import type { Axis } from "../scale/axis";
import type { Row } from "../state/derived";

/** The scroll offsets (inline: absolute, whatever the direction) and sizes the engine measured. */
export interface Viewport {
    readonly scrollInline: number;
    readonly scrollBlock: number;
    /** the scroller's client size */
    readonly width: number;
    readonly height: number;
    /** the scale header's block size and the list's inline size, measured */
    readonly header: number;
    readonly list: number;
}

/** The visible part of the chart (D11), overscan included: rows `[rowStart, rowEnd)`, time `[timeStart, timeEnd)`. */
export interface GanttWindow {
    readonly rowStart: number;
    readonly rowEnd: number;
    readonly timeStart: number;
    readonly timeEnd: number;
}

/** A visible row and its index. */
export interface VisibleRow {
    readonly index: number;
    readonly row: Row;
}

/** The roving focus (D12): a task's row, and a column (the list's, then the timeline cell). */
export interface Focus {
    readonly taskId: string;
    readonly column: number;
}

/**
 * What a view change may have changed, so an adapter re-reads only the parts it
 * `engine.adapter.affects` (a change with none may have changed anything).
 */
export interface ViewChange {
    /** the scroll offsets, so the window */
    readonly window?: boolean;
    /** the viewport's sizes: its own, the header's, the list's */
    readonly layout?: boolean;
    /** the roving focus */
    readonly focus?: boolean;
    /** a feature's preview: a drag's, a link's, a drop indicator */
    readonly preview?: boolean;
    /** the tasks whose parts a focus or a preview change touches (absent: every task) */
    readonly tasks?: readonly string[];
}

/**
 * What a part's read depends on besides the model (every commit re-reads every part): `window`
 * the visible rows, cells and links; `layout` the viewport's sizes; `row` one task's row and
 * cells (the focus); `bar` one task's bar (a preview of it); `link` one link's live path;
 * `preview` a feature's preview; `model` nothing of the engine's view.
 */
export type PartScope =
    | "window"
    | "layout"
    | "row"
    | "bar"
    | "link"
    | "preview"
    | "model";

/** What the engine tells: a view change, a tap on a task or a link, an announcement. */
export type EngineEvent =
    | { readonly type: "change"; readonly view?: ViewChange }
    | {
          readonly type: "task-click";
          readonly taskId: string;
          readonly event: MouseEvent;
      }
    | {
          readonly type: "link-click";
          readonly linkId: string;
          readonly event: MouseEvent;
      }
    | {
          readonly type: "announce";
          /** what happened: a keyboard drag grabbed, moved, dropped or cancelled; a link made */
          readonly kind: string;
          readonly taskId?: string;
          readonly start?: string;
          readonly end?: string;
          readonly linkId?: string;
      };

/** Where a press or a tap landed: the part under it, its task and link, and its own data. */
export interface PartTarget {
    readonly element: Element;
    readonly part: string;
    readonly taskId?: string;
    readonly linkId?: string;
    /** `data-edge` (resize handle), `data-end` (link handle) */
    readonly edge?: string;
}

/** A point in content coordinates: its row, its time on the axis, and its inline pixel. */
export interface ContentPoint {
    readonly row: number;
    readonly time: number;
    readonly x: number;
    /** the block pixel inside the row area */
    readonly y: number;
}

/** A gesture a feature's press starts (D14): the engine owns capture, Escape and cancels. */
export interface Gesture {
    move(point: ContentPoint): void;
    /** the release: run the one command */
    end(point: ContentPoint): void;
    cancel(): void;
}

/** What the engine lends a feature's engine part. */
export interface EngineKit {
    readonly model: GanttModel<GanttTypes>;
    root(): HTMLElement | undefined;
    viewport(): Viewport;
    axis(): Axis;
    rowHeight(): number;
    /** the list's column count (the timeline cell is the next one) */
    columns(): number;
    rtl(): boolean;
    /** the time the model counts: working time's, or the calendar's */
    time(): TimeOps;
    /** a document value on the axis (`NaN` when invalid) */
    parse(text: string): number;
    focus(): Focus | undefined;
    setFocus(taskId: string, column?: number): void;
    /** the content point of a client point (arithmetic: no layout read) */
    point(clientX: number, clientY: number): ContentPoint;
    /** the part under an event's target */
    target(element: EventTarget | null): PartTarget | undefined;
    /** scrolls the scroller by inline and block pixels */
    scrollBy(inline: number, block: number): void;
    /** tells adapters the view changed (a preview, a focus); without `view`, anything may have */
    changed(view?: ViewChange): void;
    emit(event: EngineEvent): void;
    frame(callback: () => void): void;
    timeout(callback: () => void, ms: number): () => void;
    /** one value per engine for the features that share it (a gesture session) */
    shared<V>(key: string, create: () => V): V;
    /** runs `stop` when the root is detached (an active gesture cancels); returns its remover */
    onDetach(stop: () => void): () => void;
    /** drops the click that follows a gesture's release */
    swallow(): void;
}

/** What a feature's engine part contributes. */
export interface EngineContribution {
    /** its engine keys */
    readonly get?: Readonly<Record<string, () => unknown>>;
    /** a key it takes before every other (an active keyboard gesture) */
    guardKeydown?(event: KeyboardEvent): boolean;
    /** a key it takes before the treegrid's own */
    keydown?(event: KeyboardEvent): boolean;
    /** a press it turns into a gesture (`undefined`: not its press) */
    press?(event: PointerEvent, target: PartTarget): Gesture | undefined;
    /** a press that did not become a gesture */
    tap?(event: MouseEvent, target: PartTarget): void;
    wheel?(event: WheelEvent): boolean;
    /** what it adds to a part's attributes */
    readonly attributes?: {
        readonly row?: (into: Record<string, string>, taskId: string) => void;
        readonly bar?: (into: Record<string, string>, taskId: string) => void;
    };
    attached?(root: HTMLElement): void;
    detached?(): void;
}

/** The engine's attributes of a part: the model's with the engine's state. */
export type EngineAttributes = Attributes;
