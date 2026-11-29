// The one place the core writes a style (core-and-adapters.md, "The core writes no inline style,
// with one exception"): `touch-action: none` where a drag feature takes touches, without which a
// touch browser takes the press for its own pan and cancels the gesture, and the links layer's RTL
// mirror (D13), which the engine writes itself. Only these properties; the core guard pins them.

/** Keeps the browser's own touch panning off an element while a feature takes its touches. */
export function touchAction(element: HTMLElement, none: boolean): void {
    if (none) element.style.setProperty("touch-action", "none");
    else element.style.removeProperty("touch-action");
}

/** Mirrors the links layer in a right-to-left page (its points are logical, D13). */
export function mirror(element: SVGElement | HTMLElement, rtl: boolean): void {
    if (rtl) element.style.setProperty("transform", "scaleX(-1)");
    else element.style.removeProperty("transform");
}
