// Which parts a view change may change (Issue #28): an adapter re-reads a part's slice only when
// `affects` says so, keeping the last slice otherwise, so a drag frame reads the dragged bar, its
// links, its ancestors' bars and the preview, and a scroll step the collections and the parts
// entering the window. A change the engine cannot scope (a feature's own, the clock, the columns,
// the reading direction) has no `view`: it reaches every part, as a model commit does.
import type { PartScope, ViewChange } from "./types";

/** Whether a view change may change a part's read of `scope` (of `tasks`, for a row, a bar, a link). */
export function affects(
    view: ViewChange | undefined,
    scope: PartScope,
    tasks?: readonly string[],
): boolean {
    if (!view) return true;
    switch (scope) {
        case "window":
            // the focused row stays rendered off screen (a pinned row)
            return !!(view.window || view.layout || view.focus);
        case "layout":
            return !!view.layout;
        case "preview":
            return !!view.preview;
        case "model":
            return false;
    }
    if (!(scope === "row" ? view.focus : view.preview)) return false;
    const touched = view.tasks;
    return !touched || !tasks || tasks.some((id) => touched.includes(id));
}

/** How many changes a log keeps: a part that missed more reads again. */
const KEPT = 32;

/** The last changes of one chart on screen, for its adapter's parts (see {@link affects}). */
export interface ViewLog {
    /** a number that changes on every change */
    version(): number;
    /** records a change: an engine's view change, or none (a commit: every part) */
    add(view?: ViewChange): void;
    /**
     * whether a change after version `since` may change a read of `scope` (of `tasks`); with no
     * scope, any change
     */
    changedSince(
        since: number,
        scope?: PartScope,
        tasks?: readonly string[],
    ): boolean;
}

/** A log of an adapter's changes. */
export function createViewLog(): ViewLog {
    let version = 0;
    const versions: number[] = [];
    const views: (ViewChange | undefined)[] = [];
    return {
        version: () => version,
        add(view) {
            versions.push(++version);
            views.push(view);
            if (versions.length > KEPT) {
                versions.shift();
                views.shift();
            }
        },
        changedSince(since, scope, tasks) {
            if (since === version) return false;
            // a change it missed is no longer kept
            if (!scope || (versions[0] ?? 0) > since + 1) return true;
            for (let i = versions.length - 1; i >= 0; i--) {
                if ((versions[i] as number) <= since) break;
                if (affects(views[i], scope, tasks)) return true;
            }
            return false;
        },
    };
}
