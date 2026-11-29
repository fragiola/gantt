// A value read from a model outside its chart (a toolbar, a status line beside it): read again
// after every commit, and what reads it updates only when it changed. Inside a `[ganttRoot]`, the
// adapter's `injectGanttValue` does the same with the engine too. App code: copy it freely. The
// Angular edition of examples/react's `_kit/model.ts` (an injection function for its hook).
import { DestroyRef, inject, type Signal, signal } from "@angular/core";
import type {
    GanttFeatures,
    GanttModel,
    GanttTypes,
} from "@fragiola/gantt-angular";

/**
 * `read(model)`, read again after every commit and kept while equal (`Object.is`): a signal that
 * changes only when the value does. Call it in an injection context (it stops with the component).
 */
export function injectModelValue<
    T extends GanttTypes,
    F extends GanttFeatures,
    V,
>(model: GanttModel<T, F>, read: (model: GanttModel<T, F>) => V): Signal<V> {
    const value = signal(read(model), { equal: Object.is });
    inject(DestroyRef).onDestroy(model.subscribe(() => value.set(read(model))));
    return value.asReadonly();
}
