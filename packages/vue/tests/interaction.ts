// Pointer and keyboard input as a browser sends it, then the engine's frames and Vue's flush, as
// packages/react's (its `act`).
import { nextTick } from "vue";
import { flush } from "./gantt";

/** Runs the engine's pending frames and Vue's updates until both are idle. */
export async function settle(): Promise<void> {
    for (let i = 0; i < 5; i++) {
        flush();
        await nextTick();
    }
}

export async function pointer(
    type: string,
    target: Element,
    x: number,
    y: number,
    init: Partial<PointerEventInit> = {},
): Promise<void> {
    target.dispatchEvent(
        new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            pointerId: 1,
            pointerType: "mouse",
            button: 0,
            buttons: type === "pointerup" ? 0 : 1,
            ...init,
        }),
    );
    await settle();
}

export async function key(
    target: Element,
    name: string,
    init: KeyboardEventInit = {},
): Promise<void> {
    target.dispatchEvent(
        new KeyboardEvent("keydown", {
            key: name,
            bubbles: true,
            cancelable: true,
            ...init,
        }),
    );
    await settle();
}

/** Scrolls the chart's root as a user would. */
export async function scroll(
    root: HTMLElement,
    inline: number,
    block: number,
): Promise<void> {
    root.scrollLeft = inline;
    root.scrollTop = block;
    root.dispatchEvent(new Event("scroll"));
    await settle();
}

/** The element of a part of a task. */
export function part(root: Element, taskId: string, name: string): HTMLElement {
    const element = root.querySelector(
        `[data-gantt-part="${name}"][data-task-id="${taskId}"], [data-task-id="${taskId}"] [data-gantt-part="${name}"]`,
    );
    if (!element) throw new Error(`no ${name} of ${taskId}`);
    return element as HTMLElement;
}

/** The chart's root element under `container`. */
export const rootOf = (container: Element): HTMLElement =>
    container.querySelector('[data-gantt-part="root"]') as HTMLElement;
