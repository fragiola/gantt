// A value read from a model outside its chart (a toolbar, a status line beside it): read again
// after every commit, and the component re-renders only when it changed. Inside a `Gantt.Root`, the
// adapter's `useGanttValue` does the same with the engine too. App code: copy it freely.
import type {
    GanttFeatures,
    GanttModel,
    GanttTypes,
} from "@fragiola/gantt-react";
import { useCallback, useRef, useSyncExternalStore } from "react";

/** `read(model)`, kept per committed state: compare by value (`Object.is`) for the fewest renders. */
export function useModelValue<T extends GanttTypes, F extends GanttFeatures, V>(
    model: GanttModel<T, F>,
    read: (model: GanttModel<T, F>) => V,
): V {
    const cache = useRef<{ state: unknown; read: unknown; value: V }>(
        undefined,
    );
    const subscribe = useCallback(
        (listener: () => void) => model.subscribe(() => listener()),
        [model],
    );
    const snapshot = () => {
        const last = cache.current;
        if (last && last.state === model.state && last.read === read)
            return last.value;
        const value = read(model);
        cache.current = {
            state: model.state,
            read,
            value:
                last !== undefined && Object.is(last.value, value)
                    ? last.value
                    : value,
        };
        return cache.current.value;
    };
    return useSyncExternalStore(subscribe, snapshot, snapshot);
}
