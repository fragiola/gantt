// From Calendar (fragiola/calendar, packages/angular/src/lib/inject/create-calendar-ref.ts, itself
// packages/react's with Flow's signal), same author and licence: a template or a computed that
// reads `gantt.current` follows the root as it attaches and detaches.
import { signal, untracked, type WritableSignal } from "@angular/core";
import type {
    AnyTypes,
    GanttEngine,
    GanttFeatures,
    GanttModel,
    GanttTypes,
} from "@fragiola/gantt";

/** What a gantt ref gives once its `[ganttRoot]` is rendered: the root's model and engine. */
export interface GanttHandle<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
> {
    readonly model: GanttModel<T, F>;
    readonly engine: GanttEngine<T, F>;
}

/**
 * Access to a `[ganttRoot]` from outside it (a toolbar, a menu, a test): pass it as the root's
 * `ganttRef`; `current` is the root's model and engine while it lives, `null` otherwise.
 * Reading `current` in a template, a `computed` or an `effect` follows it.
 */
export interface GanttRef<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
> {
    readonly current: GanttHandle<T, F> | null;
}

const slots = new WeakMap<object, WritableSignal<GanttHandle | null>>();

function slotOf(ref: object): WritableSignal<GanttHandle | null> {
    const slot = slots.get(ref);
    if (!slot)
        throw new Error("not a gantt ref: create it with createGanttRef");
    return slot;
}

/**
 * Creates a gantt ref, anywhere (a module, a service, a test, a component's field).
 *
 * ```ts
 * readonly gantt = createGanttRef<Types>();
 * // <div ganttRoot [ganttRef]="gantt" [defaultDocument]="doc">…</div>
 * zoomIn() { this.gantt.current?.model.run("view.next", {}); }
 * ```
 */
export function createGanttRef<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
>(): GanttRef<T, F> {
    const slot = signal<GanttHandle | null>(null);
    const ref: GanttRef<T, F> = Object.freeze({
        get current() {
            return slot() as unknown as GanttHandle<T, F> | null;
        },
    });
    slots.set(ref, slot);
    return ref;
}

/** @internal what `[ganttRoot]` calls: attaches (or, with `null`, detaches) its model and engine */
export function setGanttRef<T extends GanttTypes, F extends GanttFeatures>(
    ref: GanttRef<T, F>,
    handle: GanttHandle<T, F> | null,
): void {
    const slot = slotOf(ref);
    if ((untracked(slot) as unknown) === handle) return;
    slot.set(handle as unknown as GanttHandle | null);
}

/**
 * A gantt ref kept by the component that makes it (React's `useGanttRef`): give it to a
 * `[ganttRoot]` and read `gantt.current` in the template (a toolbar next to the chart) or in
 * handlers. It is `createGanttRef()`, named for a field next to the other injection functions.
 *
 * ```ts
 * readonly gantt = injectGanttRef<Types, typeof features>();
 * // <button type="button" (click)="gantt.current?.model.run('zoom.in', {})">Zoom in</button>
 * // <div ganttRoot [ganttRef]="gantt">…</div>
 * ```
 */
export function injectGanttRef<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
>(): GanttRef<T, F> {
    return createGanttRef<T, F>();
}
