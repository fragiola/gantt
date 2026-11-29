// Shaped like Calendar's (fragiola/calendar, packages/react/src/hooks/create-calendar-ref.ts,
// itself Tree's), same author and licence.
import type {
    AnyTypes,
    GanttEngine,
    GanttFeatures,
    GanttModel,
    GanttTypes,
} from "@fragiola/gantt";
import * as React from "react";

/** What a gantt ref gives once its `Gantt.Root` is mounted: the root's model and engine. */
export interface GanttHandle<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
> {
    readonly model: GanttModel<T, F>;
    readonly engine: GanttEngine<T, F>;
}

/**
 * Access to a `Gantt.Root` from outside it (a toolbar, a menu, a test): pass it as the root's
 * `ganttRef`; `current` is the root's model and engine while it is mounted, `null` otherwise.
 */
export interface GanttRef<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
> {
    readonly current: GanttHandle<T, F> | null;
}

interface Slot {
    handle: GanttHandle | null;
    readonly listeners: Set<() => void>;
}

const slots = new WeakMap<object, Slot>();

/**
 * Creates a gantt ref outside React (a module, a test). In a component, `useGanttRef` keeps one
 * and re-renders when it attaches.
 *
 * ```tsx
 * const gantt = createGanttRef<Types>();
 * <Gantt.Root ganttRef={gantt} defaultDocument={doc}>…</Gantt.Root>;
 * gantt.current?.model.run("task.set-expanded", { taskId: "a", expanded: false });
 * ```
 */
export function createGanttRef<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
>(): GanttRef<T, F> {
    const slot: Slot = { handle: null, listeners: new Set() };
    const ref = Object.freeze({
        get current() {
            return slot.handle as unknown as GanttHandle<T, F> | null;
        },
    });
    slots.set(ref, slot);
    return ref;
}

/** @internal what `Gantt.Root` calls: attaches (or, with `null`, detaches) its handle */
export function setGanttRef(ref: object, handle: GanttHandle | null): void {
    const slot = slots.get(ref);
    if (!slot)
        throw new Error("not a gantt ref: create it with createGanttRef");
    if (slot.handle === handle) return;
    slot.handle = handle;
    for (const listener of [...slot.listeners]) listener();
}

/**
 * A gantt ref kept by this component, which re-renders when the `Gantt.Root` it is given to
 * mounts or unmounts: read `gantt.current` in render (a toolbar next to the chart) or in handlers.
 *
 * ```tsx
 * const gantt = useGanttRef<Types, typeof features>();
 * <button onClick={() => gantt.current?.model.run("zoom.in", {})}>Zoom in</button>
 * <Gantt.Root ganttRef={gantt} features={features}>…</Gantt.Root>
 * ```
 */
export function useGanttRef<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
>(): GanttRef<T, F> {
    const [ref] = React.useState(() => createGanttRef<T, F>());
    const subscribe = React.useCallback(
        (listener: () => void) => {
            const { listeners } = slots.get(ref) as Slot;
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        [ref],
    );
    React.useSyncExternalStore(
        subscribe,
        () => ref.current,
        () => null,
    );
    return ref;
}
