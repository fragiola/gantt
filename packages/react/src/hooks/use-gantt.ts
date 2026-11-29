import type {
    AnyTypes,
    GanttEngine,
    GanttFeatures,
    GanttModel,
    GanttTypes,
} from "@fragiola/gantt";
import { GanttContext, useRequired } from "../context";

/** What `useGantt` gives: the nearest root's model and engine. */
export interface UseGanttResult<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
> {
    readonly model: GanttModel<T, F>;
    readonly engine: GanttEngine<T, F>;
}

/**
 * The nearest `Gantt.Root`'s model and engine, seen with the registry and the features you name
 * (`useGantt<Types, typeof features>()`). They are the same objects while the root's model stays:
 * read what you show with `useGanttValue`.
 */
export function useGantt<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
>(): UseGanttResult<T, F> {
    return useRequired(
        GanttContext,
        "useGantt",
        "Root",
    ) as unknown as UseGanttResult<T, F>;
}
