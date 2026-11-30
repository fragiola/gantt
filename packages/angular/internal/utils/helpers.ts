// From Calendar (fragiola/calendar, packages/angular/internal/utils/helpers.ts, itself Flow's copy of
// Tree's and Dockable's), same author and licence: the host, the input transforms, `beforeInputs`,
// and the attributes and the structural style a directive keeps on its element.
import {
    DestroyRef,
    ElementRef,
    effect,
    type Injector,
    inject,
    isSignal,
    type Signal,
    untracked,
} from "@angular/core";

/** The host element of the directive being created. */
export function injectHost(): HTMLElement {
    return inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
}

/** Runs `teardown` when the directive (or component) being created is destroyed. */
export function onDestroy(teardown: () => void): void {
    inject(DestroyRef).onDestroy(teardown);
}

/** `true` for a bare attribute (`<div ganttRoot readonly>`), else the value as a boolean. */
export function booleanInput(value: unknown): boolean {
    return value === "" || (value !== "false" && Boolean(value));
}

/** A number input that also takes its attribute's text (`columns="2"`), keeping `undefined`. */
export function optionalNumber(value: unknown): number | undefined {
    if (value === undefined || value === null || value === "") return undefined;
    const number = typeof value === "number" ? value : Number(value);
    return Number.isNaN(number) ? undefined : number;
}

/**
 * What `read` returns, or `fallback` while a required input it reads is not set yet. A part's
 * `state()` may be read by bindings on its own element (`[class.today]="day.state().day.today"`),
 * and Angular may read a binding before it sets the inputs of its element's directives: the input
 * then throws (NG0950). The read still tracks the input, so the computed that calls this runs
 * again once the input is set.
 */
export function beforeInputs<V>(fallback: V, read: () => V): V {
    try {
        return read();
    } catch (error) {
        if ((error as { code?: unknown } | null)?.code === -950)
            return fallback;
        throw error;
    }
}

/** A value, or a signal or a getter of it (an injection function's argument). */
export type ValueOrSignal<V> = V | Signal<V> | (() => V);

/** The value of a {@link ValueOrSignal} now (a signal or a getter is read, and tracked). */
export function valueNow<V>(value: ValueOrSignal<V>): V {
    return isSignal(value) || typeof value === "function"
        ? (value as () => V)()
        : value;
}

/** An element's attributes, by name: `undefined` (or absent) removes one. */
export type AttributeRecord = Readonly<Record<string, string | undefined>>;

/**
 * Writes a part's attributes on its element: the core's record for the part (`data-gantt-part`,
 * the model's `data-*`, the engine's ARIA and `tabindex`): sets the ones given that changed since
 * the last record, removes the ones no longer given. The core keeps an unchanged record the same
 * object, which writes nothing and reads no attribute. Never writes `"false"`.
 */
export function attributeWriter(
    element: Element,
): (next: AttributeRecord) => void {
    let applied: AttributeRecord = {};
    return (next) => {
        if (next === applied) return;
        for (const name in next) {
            const value = next[name];
            if (value !== undefined && applied[name] !== value)
                element.setAttribute(name, value);
        }
        for (const name in applied) {
            if (applied[name] !== undefined && next[name] === undefined)
                element.removeAttribute(name);
        }
        applied = next;
    };
}

/**
 * Keeps a part's attributes on its element ({@link attributeWriter}). A host binding is static;
 * these follow the model and the engine (a state attribute comes and goes with a gesture).
 */
export function bindAttributes(
    element: Element,
    attributes: () => AttributeRecord,
    injector?: Injector,
): void {
    const write = attributeWriter(element);
    effect(
        () => {
            const next = attributes();
            untracked(() => write(next));
        },
        injector ? { injector } : undefined,
    );
}

/** Structural inline style, camelCase keys (`insetBlockStart`): an undefined value leaves the key alone. */
export type StructuralStyle = Readonly<
    Record<string, string | number | undefined>
>;

/** The CSS name of each camelCase key, computed once per key. */
const names = new Map<string, string>();
const kebab = (key: string) => {
    let name = names.get(key);
    if (name === undefined) {
        name = key.startsWith("--")
            ? key
            : key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
        names.set(key, name);
    }
    return name;
};

/** A key a style writer set: the value it wrote, the consumer's it replaced, its last write. */
interface Owned {
    value: string;
    readonly previous: string;
    write: number;
}

/**
 * Writes a part's structural style on its element: the keys it sets win over the consumer's static
 * `style` (the directive writes them after the element is created); a key it stops setting gets
 * the consumer's value back. Every other key of the consumer's style is untouched. A key whose
 * value did not change since the last write is neither read nor written.
 */
export function styleWriter(
    element: HTMLElement,
): (next: StructuralStyle | undefined) => void {
    const style = element.style;
    const owned = new Map<string, Owned>();
    let last: StructuralStyle | undefined;
    let write = 0;
    return (next) => {
        if (next === last) return;
        last = next;
        write++;
        for (const key in next) {
            const raw = next[key];
            if (raw === undefined) continue;
            const name = kebab(key);
            const value = typeof raw === "string" ? raw : `${raw}`;
            const own = owned.get(name);
            if (own) {
                own.write = write;
                if (own.value === value) continue;
                own.value = value;
                if (style.getPropertyValue(name) !== value)
                    style.setProperty(name, value);
                continue;
            }
            const previous = style.getPropertyValue(name);
            owned.set(name, { value, previous, write });
            if (previous !== value) style.setProperty(name, value);
        }
        if (owned.size === 0) return;
        let removed = false;
        for (const [name, own] of owned) {
            if (own.write === write) continue;
            if (own.previous === "") style.removeProperty(name);
            else style.setProperty(name, own.previous);
            owned.delete(name);
            removed = true;
        }
        if (removed && element.getAttribute("style") === "") {
            element.removeAttribute("style");
        }
    };
}

/** Keeps a part's structural style on its element ({@link styleWriter}), as it changes. */
export function bindStructuralStyle(
    element: HTMLElement,
    style: () => StructuralStyle | undefined,
    injector?: Injector,
): void {
    const write = styleWriter(element);
    effect(
        () => {
            const next = style();
            untracked(() => write(next));
        },
        injector ? { injector } : undefined,
    );
}
