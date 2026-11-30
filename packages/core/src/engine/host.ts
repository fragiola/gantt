// The engine's host (D11, D25): its frames, timers and `ResizeObserver`, never the globals. Each is
// the root's `defaultView`'s, read when the root is attached, so the same engine runs in an iframe
// or a popout window; a test injects them (`createGanttEngine(model, { host })`).

/** A `ResizeObserver` constructor, as a window has it. */
export type ResizeObserverConstructor = new (
    callback: () => void,
) => {
    observe(target: Element): void;
    unobserve(target: Element): void;
    disconnect(): void;
};

/** What the engine schedules and measures with. */
export interface EngineHost {
    /** runs `callback` before the next paint */
    frame(callback: () => void): void;
    /** runs `callback` in `ms` milliseconds; returns its canceller */
    later(callback: () => void, ms: number): () => void;
    readonly ResizeObserver?: ResizeObserverConstructor;
    /** the root's computed `direction` */
    direction(element: Element): string;
}

/** The host of a root: its window's members, under the injected ones. */
export function hostOf(
    root: Element,
    injected: Partial<EngineHost> = {},
): EngineHost {
    const view = root.ownerDocument.defaultView as Window & {
        ResizeObserver?: ResizeObserverConstructor;
    };
    return {
        frame: (callback) => view.requestAnimationFrame(callback),
        later(callback, ms) {
            const id = view.setTimeout(callback, ms);
            return () => view.clearTimeout(id);
        },
        ...(view.ResizeObserver ? { ResizeObserver: view.ResizeObserver } : {}),
        direction: (element) => view.getComputedStyle(element).direction,
        ...injected,
    };
}
