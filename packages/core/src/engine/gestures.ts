// The gesture machinery (D14) the drag features share (`drag()`, `linking()`, `reorder()`): a
// feature's press returns a gesture object and this session owns everything around it, for every
// gesture alike. A mouse or pen drag starts past 4 px, a touch after a long press (unless the bar
// is focused); the pointer is captured once it starts; moves are coalesced on the root's frames
// and mapped to content points by arithmetic (no layout read); the scroller autoscrolls near its
// edges; Escape, `pointercancel`, a lost capture and a missed release (a move with no button)
// cancel; a release ends it, and the click that follows is dropped. Not in the main entry: only
// the features that drag import it.
import { touchAction } from "./structural-style";
import type { EngineKit, Gesture } from "./types";

/** How far a mouse or a pen moves before a press is a drag, in pixels. */
export const DRAG_THRESHOLD = 4;
/** The long press that starts a touch drag, in milliseconds. */
export const LONG_PRESS = 500;
/** The autoscroll's edge band and its largest step per frame, in pixels. */
const EDGE = 32;
const SPEED = 16;

/** Makes sure the engine has the gesture session (once per engine). */
export function useGestures(kit: EngineKit, longPress = LONG_PRESS): void {
    kit.shared("gestures", () => ({
        start(down: PointerEvent, gesture: Gesture) {
            const root = kit.root();
            if (!root) return;
            const doc = root.ownerDocument;
            const touch = down.pointerType === "touch";
            const focused =
                root.contains(doc.activeElement) && kit.focus() !== undefined;
            let started = false;
            let last = down;
            let queued = false;
            let done = false;
            const rect = root.getBoundingClientRect();
            const stops: (() => void)[] = [];
            const listen = (
                target: EventTarget,
                type: string,
                fn: (event: never) => void,
            ) => {
                const listener = fn as unknown as EventListener;
                target.addEventListener(type, listener);
                stops.push(() => target.removeEventListener(type, listener));
            };
            stops.push(kit.onDetach(() => finish("cancel")));
            const finish = (how: "end" | "cancel") => {
                if (done) return;
                done = true;
                for (const stop of stops) stop();
                if (started && root.hasPointerCapture?.(down.pointerId)) {
                    root.releasePointerCapture(down.pointerId);
                }
                if (touch) touchAction(root, false);
                if (!started) return;
                if (how === "end") {
                    kit.swallow();
                    gesture.end(kit.point(last.clientX, last.clientY));
                } else gesture.cancel();
            };
            const begin = () => {
                if (done || started) return;
                started = true;
                root.setPointerCapture?.(down.pointerId);
            };
            const step = () => {
                queued = false;
                if (done || !started) return;
                // near an edge, the scroller moves and the gesture follows
                const dx =
                    last.clientX < rect.left + EDGE
                        ? -SPEED
                        : last.clientX > rect.right - EDGE
                          ? SPEED
                          : 0;
                const dy =
                    last.clientY < rect.top + EDGE
                        ? -SPEED
                        : last.clientY > rect.bottom - EDGE
                          ? SPEED
                          : 0;
                if (dx || dy) kit.scrollBy(kit.rtl() ? -dx : dx, dy);
                gesture.move(kit.point(last.clientX, last.clientY));
                if (dx || dy) schedule();
            };
            const schedule = () => {
                if (!queued) {
                    queued = true;
                    kit.frame(step);
                }
            };
            if (touch) {
                touchAction(root, true);
                if (focused) begin();
                else stops.push(kit.timeout(begin, longPress));
            }
            listen(root, "pointermove", (event: PointerEvent) => {
                if (event.pointerId !== down.pointerId) return;
                if (event.buttons === 0) return finish("cancel");
                last = event;
                const far =
                    Math.hypot(
                        event.clientX - down.clientX,
                        event.clientY - down.clientY,
                    ) > DRAG_THRESHOLD;
                if (!started && far) {
                    // a touch that moves before its long press is the browser's scroll
                    if (touch) return finish("cancel");
                    begin();
                }
                schedule();
            });
            listen(root, "pointerup", (event: PointerEvent) => {
                if (event.pointerId !== down.pointerId) return;
                last = event;
                finish("end");
            });
            listen(root, "pointercancel", () => finish("cancel"));
            listen(
                root,
                "lostpointercapture",
                () => started && finish("cancel"),
            );
            listen(doc, "keydown", (event: KeyboardEvent) => {
                if (event.key === "Escape") {
                    event.preventDefault();
                    finish("cancel");
                }
            });
        },
    }));
}
