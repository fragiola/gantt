// Pointer and keyboard input as a browser sends it, inside `act`.
import { act } from "@testing-library/react";
import { flush } from "./gantt";

export function pointer(
    type: string,
    target: Element,
    x: number,
    y: number,
    init: Partial<PointerEventInit> = {},
): void {
    act(() => {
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
        flush();
    });
}

export function key(
    target: Element,
    name: string,
    init: KeyboardEventInit = {},
): void {
    act(() => {
        target.dispatchEvent(
            new KeyboardEvent("keydown", {
                key: name,
                bubbles: true,
                cancelable: true,
                ...init,
            }),
        );
        flush();
    });
}

/** Scrolls the chart's root as a user would. */
export function scroll(root: HTMLElement, inline: number, block: number): void {
    act(() => {
        root.scrollLeft = inline;
        root.scrollTop = block;
        root.dispatchEvent(new Event("scroll"));
        flush();
    });
}

/** The element of a part of a task. */
export function part(root: Element, taskId: string, name: string): HTMLElement {
    const element = root.querySelector(
        `[data-gantt-part="${name}"][data-task-id="${taskId}"], [data-task-id="${taskId}"] [data-gantt-part="${name}"]`,
    );
    if (!element) throw new Error(`no ${name} of ${taskId}`);
    return element as HTMLElement;
}

/** Renders, then runs the engine's first frames (its measures) as a browser would. */
export function settle(): void {
    act(() => flush());
}
