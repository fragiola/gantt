// Pointer and keyboard input as a browser sends it, then the engine's frames and Angular's render,
// as packages/react's (its `act`) and packages/vue's; `render` mounts a component (Calendar's).
import type { Type } from "@angular/core";
import { type ComponentFixture, TestBed } from "@angular/core/testing";
import { flush } from "./gantt";

/** The fixture of the test under way: what `settle` waits for. */
let current: ComponentFixture<unknown> | undefined;

/** Runs the engine's pending frames and Angular's renders until both are idle. */
export async function settle(): Promise<void> {
    for (let i = 0; i < 5; i++) {
        flush();
        await current?.whenStable();
        await new Promise((resolve) => setTimeout(resolve, 0));
    }
}

/** A mounted component: its element and how to change its inputs. */
export interface Rendered<C> {
    readonly fixture: ComponentFixture<C>;
    readonly container: HTMLElement;
    readonly component: C;
    /** the chart's root element */
    readonly root: HTMLElement;
    /** sets inputs of the component, then lets Angular render */
    set(inputs: Record<string, unknown>): Promise<void>;
}

/** Mounts a component in the document (focus and events need it) with its inputs, then settles. */
export async function render<C>(
    component: Type<C>,
    inputs: Record<string, unknown> = {},
): Promise<Rendered<C>> {
    const fixture = TestBed.createComponent(component);
    current = fixture as ComponentFixture<unknown>;
    document.body.append(fixture.nativeElement as HTMLElement);
    const set = async (next: Record<string, unknown>) => {
        for (const [name, value] of Object.entries(next)) {
            fixture.componentRef.setInput(name, value);
        }
        await settle();
    };
    await set(inputs);
    const container = fixture.nativeElement as HTMLElement;
    return {
        fixture,
        container,
        component: fixture.componentInstance,
        get root() {
            return rootOf(container);
        },
        set,
    };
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
