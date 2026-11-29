// A value read from a model outside its chart (a toolbar, a status line beside it): read again
// after every commit, and what reads it updates only when it changed. Inside a `Gantt.Root`, the
// adapter's `useGanttValue` does the same with the engine too. App code: copy it freely. The Vue
// edition of examples/react's `_kit/model.ts` (a composable for its hook).
import type {
    GanttFeatures,
    GanttModel,
    GanttTypes,
} from "@fragiola/gantt-vue";
import { onScopeDispose, type ShallowRef, shallowRef } from "vue";

/**
 * `read(model)`, read again after every commit and kept while equal (`Object.is`): a ref that
 * changes only when the value does. Call it in a component's `setup` (it stops with it).
 */
export function useModelValue<T extends GanttTypes, F extends GanttFeatures, V>(
    model: GanttModel<T, F>,
    read: (model: GanttModel<T, F>) => V,
): Readonly<ShallowRef<V>> {
    const value = shallowRef(read(model));
    onScopeDispose(
        model.subscribe(() => {
            const next = read(model);
            if (!Object.is(next, value.value)) value.value = next;
        }),
    );
    return value;
}
