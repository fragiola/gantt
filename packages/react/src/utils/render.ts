// How every primitive renders its element (components/primitives.md, the primitive contract):
// `render` (an element its props merge into, or a function of the props and the state), never
// `asChild`; `ref` a plain prop merged with the primitive's; the consumer's props forwarded over
// the primitive's (handlers composed, the primitive's first; class names joined); `className` and
// `style` a value or a function of the state; the primitive's structural style always wins.
// Shaped like Calendar's (fragiola/calendar, packages/react/src/utils/use-render.ts, itself from
// Dockable's), same author and licence, written smaller for the size budget.
import * as React from "react";

/** Props a `render` function receives: spread them onto the element it returns. */
export type RenderedProps<E extends Element = HTMLElement> =
    React.HTMLAttributes<E> & {
        ref: React.RefCallback<E>;
        [dataAttribute: `data-${string}`]: string | undefined;
    };

/** Replaces the element a primitive renders: an element, or a function of the props and the state. */
export type RenderProp<State, E extends Element = HTMLElement> =
    | React.ReactElement
    | ((props: RenderedProps<E>, state: State) => React.ReactElement);

/** The props every primitive accepts on top of its element's own. */
export interface PrimitiveProps<State, E extends Element = HTMLElement> {
    /** replaces the rendered element (never `asChild`) */
    render?: RenderProp<State, E> | undefined;
    /** a class name, or a function of the primitive's state returning one */
    className?: string | ((state: State) => string | undefined) | undefined;
    /** a style, or a function of the state returning one; the primitive's structural keys win */
    style?:
        | React.CSSProperties
        | ((state: State) => React.CSSProperties | undefined)
        | undefined;
    ref?: React.Ref<E> | undefined;
}

/** The props of a primitive that renders an HTML element (a `div` by default). */
export type DivPrimitiveProps<State> = PrimitiveProps<State> &
    Omit<React.HTMLAttributes<HTMLElement>, "className" | "style" | "children">;

/** The props of a primitive that renders an SVG element. */
export type SvgPrimitiveProps<State> = PrimitiveProps<State, SVGElement> &
    Omit<React.SVGAttributes<SVGElement>, "className" | "style" | "children">;

type AnyProps = Record<string, unknown>;

/** `external` over `internal`: handlers composed (internal first), class names joined. */
export function mergeProps(internal: AnyProps, external: AnyProps): AnyProps {
    const merged: AnyProps = { ...internal };
    for (const key in external) {
        const value = external[key];
        const own = merged[key];
        if (value === undefined) continue;
        merged[key] =
            /^on[A-Z]/.test(key) &&
            typeof own === "function" &&
            typeof value === "function"
                ? (...args: unknown[]) => {
                      own(...args);
                      value(...args);
                  }
                : key === "className" && own
                  ? `${own} ${value}`
                  : value;
    }
    return merged;
}

/** Sets a ref (a callback or an object); returns what undoes it. */
function setRef<T>(ref: React.Ref<T> | undefined, value: T): () => void {
    if (typeof ref === "function") {
        const cleanup = ref(value);
        return typeof cleanup === "function" ? cleanup : () => ref(null);
    }
    if (ref) {
        ref.current = value;
        return () => {
            ref.current = null;
        };
    }
    return () => {};
}

/** What a primitive's hook gives its element. */
export interface PartElement {
    /** ARIA, `data-*`, handlers and children */
    readonly props: AnyProps;
    /** structural style: always wins */
    readonly style?: React.CSSProperties | undefined;
    /** a default style the consumer's overrides (a sticky cell's inset) */
    readonly base?: React.CSSProperties | undefined;
    /** the primitive's own ref */
    readonly ref?: React.Ref<Element> | undefined;
}

/**
 * Renders a primitive's element. The merged ref keeps its identity while the primitive's own
 * ref does: the consumer's refs are read when the element attaches, so an inline callback ref
 * never makes React detach and re-attach the primitive's.
 */
export function useRender<State>(
    tag: string,
    // biome-ignore lint/suspicious/noExplicitAny: any primitive's own props
    componentProps: PrimitiveProps<State, any> | Record<string, unknown>,
    state: State,
    part: PartElement,
): React.ReactElement {
    const { render, className, style, ref, ...external } =
        componentProps as PrimitiveProps<State> & AnyProps;
    const element =
        render && typeof render !== "function"
            ? (render as React.ReactElement<AnyProps>)
            : undefined;
    const consumer = React.useRef<unknown[]>([]);
    consumer.current = [ref, element?.props.ref];
    const own = part.ref;
    const merged = React.useCallback(
        (value: Element | null) => {
            const undo = [own, ...consumer.current].map((r) =>
                setRef(r as React.Ref<Element | null>, value),
            );
            return () => {
                for (const u of undo) u();
            };
        },
        [own],
    );
    const props = mergeProps(part.props, external);
    const cls = typeof className === "function" ? className(state) : className;
    if (cls !== undefined) props.className = cls;
    props.style = {
        ...part.base,
        ...(typeof style === "function" ? style(state) : style),
        ...part.style,
    };
    props.ref = merged;
    if (typeof render === "function")
        return render(props as unknown as RenderedProps, state);
    if (element) {
        const next = mergeProps(props, element.props);
        next.style = {
            ...(element.props.style as React.CSSProperties),
            ...(props.style as React.CSSProperties),
        };
        next.ref = merged;
        return React.cloneElement(element, next);
    }
    return React.createElement(tag, props);
}
