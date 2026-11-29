// The engine part of `zoom()` (D17): Ctrl/Cmd+wheel and a trackpad's pinch (a wheel with `ctrlKey`)
// zoom anchored at the pointer: the date under it stays under it. Deltas are normalised (pixels,
// lines, pages) and coalesced once per frame, the step capped, so a trackpad is not too fast. A
// `zoom.*` command run from elsewhere keeps its `anchor` date (or the view's centre) in place.
import type { EngineContribution, EngineKit } from "../engine/types";
import type { ZoomLevel } from "../features/types";
import type { Axis } from "../scale/axis";
import { tOf, xOf } from "../scale/axis";
import { type ZoomState, zoomBy } from "./levels";

/** How much a pixel of wheel zooms, and the largest step of one frame. */
const RATE = 0.002;
const CAP = 1.25;

export function zoomEngine(
    kit: EngineKit,
    levels: readonly ZoomLevel[],
): EngineContribution {
    const m = kit.model;
    let delta = 0;
    let queued = false;
    let anchor: { time: number; offset: number } | undefined;
    let axis: Axis | undefined;
    let stop: (() => void) | undefined;
    /** Puts `time` back at `offset` pixels from the view's inline start. */
    const keep = (time: number, offset: number) => {
        kit.frame(() =>
            kit.scrollBy(
                xOf(kit.axis(), time) - offset - kit.viewport().scrollInline,
                0,
            ),
        );
    };
    return {
        wheel(event) {
            if (!event.ctrlKey && !event.metaKey) return false;
            const scale =
                event.deltaMode === 1
                    ? 16
                    : event.deltaMode === 2
                      ? kit.viewport().height
                      : 1;
            delta += event.deltaY * scale;
            const p = kit.point(event.clientX, event.clientY);
            anchor = {
                time: p.time,
                offset: p.x - kit.viewport().scrollInline,
            };
            if (!queued) {
                queued = true;
                kit.frame(() => {
                    queued = false;
                    const factor = Math.min(
                        CAP,
                        Math.max(1 / CAP, Math.exp(-delta * RATE)),
                    );
                    delta = 0;
                    const next = zoomBy(
                        levels,
                        m.state.zoom as ZoomState,
                        factor,
                    );
                    m.run("zoom.set", next, { meta: { anchor } });
                });
            }
            return true;
        },
        attached() {
            axis = kit.axis();
            stop = m.subscribe((event) => {
                const before = axis;
                axis = kit.axis();
                if (!event.command.startsWith("zoom.") || !before) return;
                const view = kit.viewport();
                const given = event.meta?.anchor as typeof anchor;
                const text = (event.payload as { anchor?: string }).anchor;
                const time =
                    given?.time ??
                    (text
                        ? kit.parse(text)
                        : tOf(
                              before,
                              view.scrollInline + (view.width - view.list) / 2,
                          ));
                const offset =
                    given?.offset ?? xOf(before, time) - view.scrollInline;
                keep(time, offset);
            });
        },
        detached: () => stop?.(),
    };
}
