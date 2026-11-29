// One store per root: every commit of the model and every view change of the engine (a scroll
// frame's window, the focus, a gesture's preview, a measurement) bump one version. Each part reads
// its own slice through `useGanttValue`: read again on a bump, the last value kept while equal, so
// a change re-renders only the parts whose slice changed (fine-grained subscriptions, ground
// rule 2). The store also holds the layers the previews portal into (the rows, the links' SVG).
import type { GanttEngine, GanttModel } from "@fragiola/gantt";

/** A layer a preview portals into. */
export type LayerName = "rows" | "links";

/** The root's store. */
export interface GanttStore {
    /** changes whenever the model, the engine's view or a layer does */
    version(): number;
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
    let version = 0;
    const listeners = new Set<() => void>();
    const layers: Partial<Record<LayerName, Element | null>> = {};
    let stop: (() => void)[] = [];
    const bump = () => {
        version++;
        for (const listener of [...listeners]) listener();
    };
    return {
        version: () => version,
        subscribe(listener) {
            if (listeners.size === 0) {
                stop = [
                    model.subscribe(bump),
                    engine.subscribe((event) => {
                        if (event.type === "change") bump();
                    }),
                ];
            }
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) for (const s of stop) s();
            };
        },
        layer: (name) => layers[name] ?? null,
        setLayer(name, element) {
            if (layers[name] === element) return;
            layers[name] = element;
            bump();
        },
    };
}
