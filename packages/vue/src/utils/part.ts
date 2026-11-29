// What a part composable returns (`{ state, props }`, components/primitives.md: hooks have one
// shape), and how a primitive renders the element of its composable.
import type { ComputedRef, CSSProperties, Slot, VNodeChild } from "vue";
import type { PrimitiveContext } from "./primitive";
import { type AsProp, type ElementRef, renderElement } from "./render";

/** The props a part composable gives its element: bind them on it (`v-bind="props"`). */
export type PartElementProps = Record<string, unknown> & {
    /** its structural style */
    style?: CSSProperties | undefined;
};

/** What a part composable returns: its state, and the props for its element (`v-bind` them). */
export interface PartComposableResult<S> {
    state: ComputedRef<S>;
    props: ComputedRef<PartElementProps>;
}

/** @internal a length in pixels (Vue adds no unit to a number) */
export const px = (value: number | undefined): string | undefined =>
    value === undefined ? undefined : `${value}px`;

/** @internal how a primitive renders: its tag, `as`, the consumer's attributes and slots */
export interface PartRender {
    tag: string;
    as?: AsProp | undefined;
    // biome-ignore lint/suspicious/noExplicitAny: any primitive's slots
    context: PrimitiveContext<any>;
    /** the primitive's template ref */
    ref?: ElementRef | undefined;
    /** a default style the consumer's overrides */
    base?: CSSProperties | undefined;
    /** the content (default: the default slot with the state) */
    children?: (() => VNodeChild) | undefined;
}

/** @internal renders a part's element from its state and props (its `style` structural) */
export function renderPart<S>(
    options: PartRender,
    state: S,
    props: PartElementProps,
): VNodeChild {
    const { style, ...rest } = props;
    const { attrs } = options.context;
    const slots = options.context.slots as Record<string, Slot | undefined>;
    return renderElement({
        tag: options.tag,
        as: options.as,
        attrs,
        render: slots.render,
        state,
        props: rest,
        style,
        base: options.base,
        ref: options.ref,
        children: options.children ?? (() => slots.default?.(state)),
    });
}
