// A part's wiring on its element (React's `useRender`, Vue's `renderPart`): the core's attribute
// record kept on it, and its structural style, which wins over the app's. And a structural part
// (`*ganttBar`, the previews): one view while it shows, none otherwise, its first element the part,
// in a root view of its own (`SlotViews`): its changes check only its view.
import {
    effect,
    type Injector,
    inject,
    type Signal,
    TemplateRef,
    ViewContainerRef,
} from "@angular/core";
import {
    type AttributeRecord,
    bindAttributes,
    bindStructuralStyle,
    onDestroy,
    type StructuralStyle,
} from "./helpers";
import { type SignalContext, SlotViews } from "./views";

/** Binds a part to its element: its attributes and its structural style, kept as they change. */
export function bindPart(
    element: HTMLElement,
    attributes: () => AttributeRecord,
    style: () => StructuralStyle | undefined,
    injector?: Injector,
): void {
    bindAttributes(element, attributes, injector);
    bindStructuralStyle(element, style, injector);
}

/** A structural part's views, as its directive sees them. */
export interface PartViews {
    /** checks its view with the next render (the template it is in was checked) */
    markForCheck(): void;
}

/** The context of a structural part's template: its state (`let-bar`). */
export interface PartContext<S> {
    $implicit: S;
}

/**
 * The view of the structural directive being created (call it in its constructor): one while
 * `state()` is defined, its context the state, its first element bound by `bind`. With `layer`
 * (a preview), its nodes go into the layer's element (the rows' or the links' SVG), and there is no
 * view while the layer has none (Vue's `Teleport`, React's portal). Its view is checked whenever
 * the template it is in is: call `markForCheck()` from the directive's `ngDoCheck`.
 */
export function bindPartView<S>(
    state: Signal<S | undefined>,
    bind: (
        element: HTMLElement,
        context: SignalContext<PartContext<S>> & PartContext<S>,
        injector: Injector,
    ) => void,
    layer?: () => Element | null,
): PartViews {
    const here = inject(ViewContainerRef).element.nativeElement as Comment;
    const views = new SlotViews<PartContext<S>>(
        here,
        inject<TemplateRef<PartContext<S>>>(TemplateRef),
        { bind },
    );
    /** the anchor in the layer it is in (a comment at its end) */
    let placed: { layer: Element; anchor: Comment } | undefined;
    effect(() => {
        const now = state();
        const target = layer ? layer() : null;
        if (layer) {
            if (target && placed?.layer !== target) {
                placed?.anchor.parentNode?.removeChild(placed.anchor);
                const anchor = target.ownerDocument.createComment("");
                target.appendChild(anchor);
                placed = { layer: target, anchor };
                views.moveTo(anchor);
            }
            if (!target) {
                views.clear();
                return;
            }
        }
        views.sync(
            now === undefined
                ? []
                : [{ key: "part", context: { $implicit: now } }],
        );
    });
    onDestroy(() => {
        views.clear();
        placed?.anchor.parentNode?.removeChild(placed.anchor);
    });
    return views;
}
