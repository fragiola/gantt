// The views the Gantt's template directives render, one per entity, keyed. From Calendar
// (fragiola/calendar, packages/angular/internal/utils/views.ts), same author and licence, with a
// view's own injector (a row's view gives its row to the parts inside) and a layer to move a
// part's elements into (the previews).
//
// `SlotViews` (a collection part's per-entity template: a scale row, a scale cell, a row, a
// link): each view in a root view of its own (Flow's `FlowSlot`), its elements placed before
// the template's anchor. Angular refreshes a template's embedded views with their component (a
// signal read in one marks the component), so a row's view in the app's component would be
// checked again whenever any row changed; in a view of its own, only the view whose context
// changed is (React's `MemoCall`). The views are still checked whenever the template they
// are in is (`markForCheck` from the directive's `ngDoCheck`), as embedded views are, so app state
// a template reads is never stale.
//
// A structural part (`*ganttBar`, `*ganttBaseline`, the previews) is a `SlotViews` of one view too,
// its first element bound to the part: an embedded view shares its component's signal consumer,
// so a bar's view in the row's view (or a preview's in the app's) would check the row (or the app)
// on every drag frame.
//
// `SignalContext` and `SlotViews` are from Flow (fragiola/flow,
// packages/angular/src/lib/utils/views.ts, its `SignalContext` Dockable's), same author and
// licence.
import {
    ApplicationRef,
    ChangeDetectionStrategy,
    Component,
    type ComponentRef,
    createComponent,
    type DestroyableInjector,
    type EmbeddedViewRef,
    EnvironmentInjector,
    Injector,
    inject,
    type Signal,
    signal,
    type TemplateRef,
    untracked,
    ViewContainerRef,
    type WritableSignal,
} from "@angular/core";

/**
 * A template context whose fields are signals behind getters: a view reads them while it renders,
 * so setting a field renders that view again, and nothing else.
 */
export class SignalContext<V extends object> {
    private readonly fields: { [K in keyof V]: WritableSignal<V[K]> };

    constructor(initial: V) {
        const fields = {} as { [K in keyof V]: WritableSignal<V[K]> };
        for (const key of Object.keys(initial) as (keyof V)[]) {
            fields[key] = signal(initial[key]);
            Object.defineProperty(this, key, {
                enumerable: true,
                get: () => fields[key](),
            });
        }
        this.fields = fields;
    }

    /** A field as a signal (what a view's injector gives the parts inside it). */
    field<K extends keyof V>(key: K): Signal<V[K]> {
        return this.fields[key].asReadonly();
    }

    /** Sets the fields that changed. */
    update(next: V): void {
        for (const key of Object.keys(next) as (keyof V)[]) {
            const field = this.fields[key];
            if (field && !Object.is(untracked(field), next[key])) {
                field.set(next[key]);
            }
        }
    }
}

/** A {@link SignalContext}, seen as the context type its template declares. */
export function signalContext<V extends object>(
    initial: V,
): SignalContext<V> & V {
    return new SignalContext(initial) as SignalContext<V> & V;
}

/**
 * The root view an entity's view lives in: a component with no template whose host stays out of
 * the document; its container (next to its host) holds the entity's view, whose elements are
 * moved to their place.
 */
@Component({
    selector: "gantt-slot",
    template: "",
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GanttSlot {
    /** where the entity's view is created */
    readonly container = inject(ViewContainerRef);
}

interface Slot<C extends object> {
    readonly ref: ComponentRef<GanttSlot>;
    /** the injector of what binds its element (effects), destroyed with it */
    readonly injector: DestroyableInjector | undefined;
    /** where its view's elements are made, out of the document */
    readonly box: HTMLElement;
    readonly view: EmbeddedViewRef<SignalContext<C> & C>;
}

/** An entity's view to show: its key and its template context. */
export interface ViewItem<C extends object> {
    readonly key: string;
    readonly context: C;
}

/** How a {@link SlotViews} makes its views. */
export interface SlotViewsOptions<C extends object> {
    /** the injector of an entity's view, from its context (its fields are signals) */
    readonly injectorOf?: (
        context: SignalContext<C> & C,
        parent: Injector,
    ) => Injector;
    /**
     * binds a new view's first element (a structural part's), with an injector destroyed with the
     * view (its effects)
     */
    readonly bind?: (
        element: HTMLElement,
        context: SignalContext<C> & C,
        injector: Injector,
    ) => void;
}

/** The views of a template, one per key, each in a root view of its own, placed before `anchor`. */
export class SlotViews<C extends object> {
    private readonly slots = new Map<string, Slot<C>>();
    private readonly app = inject(ApplicationRef);
    private readonly environmentInjector = inject(EnvironmentInjector);
    private readonly elementInjector = inject(Injector);

    constructor(
        private anchor: Comment,
        private readonly template: TemplateRef<C>,
        private readonly options: SlotViewsOptions<C> = {},
    ) {}

    /** Moves the views before another anchor (a preview's layer): they are made again there. */
    moveTo(anchor: Comment): void {
        if (anchor === this.anchor) return;
        this.clear();
        this.anchor = anchor;
    }

    /**
     * Brings the views to `items`, in their order before the anchor: a key that stays keeps its
     * view and its elements (its context updated: only a changed field renders it again), a new
     * key creates one, a key that goes destroys its view.
     */
    sync(items: readonly ViewItem<C>[]): void {
        untracked(() => {
            const keep = new Set(items.map((item) => item.key));
            for (const [key, slot] of this.slots) {
                if (!keep.has(key)) {
                    this.destroy(slot);
                    this.slots.delete(key);
                }
            }
            const ordered: Slot<C>[] = [];
            for (const { key, context } of items) {
                let slot = this.slots.get(key);
                if (slot) {
                    slot.view.context.update(context);
                } else {
                    slot = this.create(context);
                    this.slots.set(key, slot);
                }
                ordered.push(slot);
            }
            // in order, from the last: each view's nodes before the next one's
            const parent = this.anchor.parentNode;
            let next: Node = this.anchor;
            for (let i = ordered.length - 1; i >= 0; i--) {
                const slot = ordered[i];
                if (!slot) continue;
                const nodes = (slot.view.rootNodes as Node[]).filter(
                    (node) =>
                        node.parentNode === parent ||
                        node.parentNode === slot.box,
                );
                const last = nodes.at(-1);
                if (last && last.nextSibling !== next) {
                    for (const node of nodes) parent?.insertBefore(node, next);
                }
                next = nodes[0] ?? next;
            }
        });
    }

    /** Has every view checked with the next render (the template they are in was). */
    markForCheck(): void {
        for (const slot of this.slots.values()) {
            slot.ref.changeDetectorRef.markForCheck();
        }
    }

    clear(): void {
        for (const slot of this.slots.values()) this.destroy(slot);
        this.slots.clear();
    }

    private destroy(slot: Slot<C>): void {
        slot.injector?.destroy();
        slot.ref.destroy();
    }

    private create(context: C): Slot<C> {
        const document = this.anchor.ownerDocument;
        // the slot's host, and the view next to it, stay out of the document
        const box = document.createElement("div");
        const host = document.createElement("gantt-slot");
        // `appendChild`: a server render's DOM (Domino) has no `append`
        box.appendChild(host);
        const ref = createComponent(GanttSlot, {
            environmentInjector: this.environmentInjector,
            elementInjector: this.elementInjector,
            hostElement: host,
        });
        this.app.attachView(ref.hostView);
        const fields = signalContext(context);
        const view = ref.instance.container.createEmbeddedView(
            this.template as unknown as TemplateRef<SignalContext<C> & C>,
            fields,
            this.options.injectorOf
                ? {
                      injector: this.options.injectorOf(
                          fields,
                          this.elementInjector,
                      ),
                  }
                : undefined,
        );
        ref.changeDetectorRef.markForCheck();
        let injector: DestroyableInjector | undefined;
        const bind = this.options.bind;
        if (bind) {
            injector = Injector.create({
                providers: [],
                parent: this.elementInjector,
            });
            const element = (view.rootNodes as Node[]).find(
                (node): node is HTMLElement => node.nodeType === 1,
            );
            if (element) bind(element, fields, injector);
        }
        return { ref, box, view, injector };
    }
}
