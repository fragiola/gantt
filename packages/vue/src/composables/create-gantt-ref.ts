// Shaped like Calendar's (fragiola/calendar, packages/vue/src/composables/create-calendar-ref.ts,
// itself Tree's), same author and licence.
import type {
    AnyTypes,
    GanttEngine,
    GanttFeatures,
    GanttModel,
    GanttTypes,
} from "@fragiola/gantt";
import { markRaw, type ShallowRef, shallowRef, toRaw } from "vue";

/** What a gantt ref gives once its `Gantt.Root` is mounted: the root's model and engine. */
export interface GanttHandle<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
> {
    readonly model: GanttModel<T, F>;
    readonly engine: GanttEngine<T, F>;
}

declare const ganttRefBrand: unique symbol;

/**
 * Access to a `Gantt.Root` from outside it (a toolbar, a menu, a test): pass it as the root's
 * `gantt-ref`; `value` is the root's model and engine while it is mounted, `null` otherwise.
 * `value` is reactive, so a render that reads it re-renders when the root mounts or unmounts.
 *
 * It is not a Vue ref: a template does not unwrap it, so `:gantt-ref="gantt"` passes the gantt ref
 * itself, and the template reads `gantt.value`, as a script does.
 */
export interface GanttRef<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
> {
    /** the root's model and engine while it is mounted, `null` otherwise */
    readonly value: GanttHandle<T, F> | null;
    /** only `createGanttRef` and `useGanttRef` make a gantt ref */
    readonly [ganttRefBrand]: true;
}

/** the reactive value behind each gantt ref, which only `Gantt.Root` sets */
const handles = new WeakMap<object, ShallowRef<GanttHandle | null>>();

/**
 * Creates a gantt ref anywhere (a module, a test, `setup`, where `useGanttRef` says the same).
 *
 * ```ts
 * const gantt = createGanttRef<Types>();
 * // <Gantt.Root :gantt-ref="gantt" :default-document="doc">…</Gantt.Root>
 * gantt.value?.model.run("task.set-expanded", { taskId: "a", expanded: false });
 * ```
 */
export function createGanttRef<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
>(): GanttRef<T, F> {
    const handle = shallowRef<GanttHandle | null>(null);
    // a plain object, never made reactive: a template neither unwraps it nor wraps it in a proxy
    const gantt = markRaw({
        get value() {
            return handle.value;
        },
    });
    handles.set(gantt, handle);
    return gantt as unknown as GanttRef<T, F>;
}

/** @internal what `Gantt.Root` calls: attaches (or, with `null`, detaches) its handle */
export function setGanttRef(gantt: object, handle: GanttHandle | null): void {
    const current = handles.get(toRaw(gantt));
    if (!current) {
        throw new TypeError(
            "Gantt.Root: `gantt-ref` takes a gantt ref from useGanttRef or createGanttRef",
        );
    }
    current.value = handle;
}

/**
 * A gantt ref for this component: pass it as a `Gantt.Root`'s `gantt-ref`, and read `gantt.value`
 * in the template (a toolbar next to the chart, which re-renders when the root mounts) or in
 * handlers.
 *
 * ```vue
 * <script setup lang="ts">
 * const gantt = useGanttRef<Types, typeof features>();
 * </script>
 * <template>
 *     <button @click="gantt.value?.model.run('zoom.in', {})">Zoom in</button>
 *     <Gantt.Root :gantt-ref="gantt" :features="features">…</Gantt.Root>
 * </template>
 * ```
 */
export function useGanttRef<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
>(): GanttRef<T, F> {
    return createGanttRef<T, F>();
}
