// One store per root: every commit of the model and every view change of the engine (a scroll
// frame's window, the focus, a gesture's preview, a measurement) bump one version. The store keeps
// the last changes (the core's `createViewLog`), so a part asks whether one since its last read may
// change its slice (`changedSince`: the core's `affects` for its scope, Issue #28) and skips the
// read otherwise; a slice read again is kept while equal, so the part re-renders only when it
// changed (fine-grained reads and renders, ground rule 2). The store also holds the layers the
// previews portal into (the rows, the links' SVG). Shaped like Calendar's store
// (fragiola/calendar, packages/react/src/utils/calendar-store.ts), same author and licence.
import {
    createViewLog,
    type GanttEngine,
    type GanttModel,
    type ViewChange,
    type ViewLog,
} from "@fragiola/gantt";

/** A layer a preview portals into. */
export type LayerName = "rows" | "links";

/** The root's store. */
export interface GanttStore {
    /** changes whenever the model, the engine's view or a layer does */
    version(): number;
    /** whether a change after version `since` may change a read of `scope` (of `tasks`) */
    changedSince: ViewLog["changedSince"];
    subscribe(listener: () => void): () => void;
    /** the element of a layer, once it is mounted */
    layer(name: LayerName): Element | null;
    setLayer(name: LayerName, element: Element | null): void;
}

/** The store of a model and its engine. */
export function createGanttStore(
    model: GanttModel,
    engine: GanttEngine,
): GanttStore {
    const log = createViewLog();
    const listeners = new Set<() => void>();
    const layers: Partial<Record<LayerName, Element | null>> = {};
    let stop: (() => void)[] = [];
    const bump = (view?: ViewChange) => {
        log.add(view);
        for (const listener of [...listeners]) listener();
    };
    return {
        version: log.version,
        changedSince: log.changedSince,
        subscribe(listener) {
            listeners.add(listener);
            if (listeners.size === 1) {
                stop = [
                    model.subscribe(() => bump()),
                    engine.subscribe((event) => {
                        if (event.type === "change") bump(event.view);
                    }),
                ];
                // what changed before the first subscription (the root's attach measures in its
                // ref) was not recorded: every part reads again
                bump();
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) for (const s of stop) s();
            };
        },
        layer: (name) => layers[name] ?? null,
        setLayer(name, element) {
            if (layers[name] === element) return;
            layers[name] = element;
            bump({ preview: true, tasks: [] });
        },
    };
}
