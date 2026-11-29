import type {
    AnyTypes,
    GanttEngine,
    GanttFeatures,
    GanttModel,
    GanttTypes,
} from "@fragiola/gantt";
import { useGanttContext } from "../context";

/** What `useGantt` gives: the enclosing root's model and engine. */
export interface UseGanttResult<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
> {
    readonly model: GanttModel<T, F>;
    readonly engine: GanttEngine<T, F>;
}

/**
 * The enclosing `Gantt.Root`'s model and engine, seen with the registry and the features you name
 * (`useGantt<Types, typeof features>()`): a child cannot infer them through injection. Call it in
 * `setup`: another model remounts the root, so they never change for a component. They are not
 * reactive: read what you show with `useGanttValue`.
 */
export function useGantt<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
>(): UseGanttResult<T, F> {
    const { model, engine } = useGanttContext("useGantt");
    return { model, engine } as unknown as UseGanttResult<T, F>;
}
