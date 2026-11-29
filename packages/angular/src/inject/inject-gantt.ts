// The root's model and engine (React's `useGantt`, Vue's), and a value read from them (React's
// `useGanttValue`): signals, so a template or a computed that reads them follows the chart.
import { computed, type Signal } from "@angular/core";
import type {
    AnyTypes,
    GanttEngine,
    GanttFeatures,
    GanttModel,
    GanttTypes,
} from "@fragiola/gantt";
import {
    ganttValue,
    injectGanttContext,
    typedEngine,
    typedModel,
} from "@fragiola/gantt-angular/internal";

export interface InjectGanttResult<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
> {
    /** the model of the enclosing `[ganttRoot]`: `model().run("task.update", …)`, `model().get(…)` */
    model: Signal<GanttModel<T, F>>;
    /** its engine: screen actions (`engine().run("scroll-to", { taskId })`) and screen facts */
    engine: Signal<GanttEngine<T, F>>;
}

/**
 * The model and the engine of the enclosing `[ganttRoot]`. Pass the model's registry and features
 * as the type arguments (`injectGantt<Types, typeof features>()`): a child cannot infer them
 * through injection. Call it in an injection context (a constructor or a field initializer).
 */
export function injectGantt<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
>(): InjectGanttResult<T, F> {
    const context = injectGanttContext("injectGantt");
    return {
        model: computed(() => typedModel<T, F>(context.model())),
        engine: computed(() => typedEngine<T, F>(context.engine())),
    };
}

/**
 * A value read from the enclosing `[ganttRoot]`'s model and engine, as a signal kept while equal
 * (arrays and records compared entry by entry): a template that reads it renders again only when
 * it changes. Read only what you show. Call it in an injection context.
 *
 * ```ts
 * readonly level = injectGanttValue((model) => model.get("zoom-level").level);
 * ```
 */
export function injectGanttValue<
    S,
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = GanttFeatures,
>(read: (model: GanttModel<T, F>, engine: GanttEngine<T, F>) => S): Signal<S> {
    const context = injectGanttContext("injectGanttValue");
    return ganttValue(context, () =>
        read(
            typedModel<T, F>(context.model()),
            typedEngine<T, F>(context.engine()),
        ),
    );
}
