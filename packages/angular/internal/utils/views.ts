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
// are in is (Angular checks a view made from an app's template whenever that template is: a
// transplanted view), so app state a template reads is never stale. A collection pools the root
// views (and their views' injectors) of the entities leaving the window, bounded, and gives them
// to the entities entering it: a scroll step creates no root view once the pool is warm, and each
// entity's view is made anew from the template, so nothing of one entity's view reaches another's.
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
    DestroyRef,
    type EffectRef,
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

/** A root view with no view in it: a `GanttSlot` and the box its host is in. */
interface Bare {
    readonly ref: ComponentRef<GanttSlot>;
    /** where its view's elements are made, out of the document */
    readonly box: HTMLElement;
}

/** A root view and what its entity's view is made with: kept in a collection's pool. */
interface Root<C extends object> extends Bare {
    /** its view's context, updated for each entity */
    readonly fields: SignalContext<C> & C;
    /** its view's injector (a row's: its row), from `fields` */
    readonly viewInjector: Injector | undefined;
}

interface Slot<C extends object> extends Root<C> {
    /** the effect that binds its element (a structural part's), destroyed with it */
    readonly bound: EffectRef | undefined;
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
     * binds a new view's first element (a structural part's) by an effect created with `injector`
     * and `manualCleanup`, destroyed with the view: no injector is made per view
     */
    readonly bind?: (
        element: HTMLElement,
        context: SignalContext<C> & C,
        injector: Injector,
    ) => EffectRef;
    /** how many root views it keeps for the entities entering (a collection's; none by default) */
    readonly pool?: number;
}

/** How many bare root views an application keeps for any part's view (a bar's, a preview's). */
const FREE = 256;

/** The bare root views of each application (its environment), free for any {@link SlotViews}. */
const free = new WeakMap<EnvironmentInjector, Bare[]>();

/**
 * How many {@link SlotViews} each application has alive: its free root views are destroyed with
 * the last one (the last chart), and none is kept while there is none.
 */
const live = new WeakMap<EnvironmentInjector, number>();

/** The views of a template, one per key, each in a root view of its own, placed before `anchor`. */
export class SlotViews<C extends object> {
    private readonly slots = new Map<string, Slot<C>>();
    /** the root views of entities that left, for the next ones entering */
    private readonly pool: Root<C>[] = [];
    private readonly app = inject(ApplicationRef);
    private readonly environmentInjector = inject(EnvironmentInjector);
    private readonly elementInjector = inject(Injector);

    constructor(
        private anchor: Comment,
        private readonly template: TemplateRef<C>,
        private readonly options: SlotViewsOptions<C> = {},
    ) {
        const env = this.environmentInjector;
        live.set(env, (live.get(env) ?? 0) + 1);
        inject(DestroyRef).onDestroy(() => {
            const left = (live.get(env) ?? 1) - 1;
            if (left > 0) {
                live.set(env, left);
                return;
            }
            live.delete(env);
            for (const { ref } of free.get(env)?.splice(0) ?? []) ref.destroy();
        });
    }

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

    clear(): void {
        for (const slot of this.slots.values()) this.destroy(slot, false);
        this.slots.clear();
        for (const root of this.pool.splice(0)) this.release(root);
    }

    /**
     * Destroys a slot's view; its root view goes to the collection's pool while it has room
     * (`keep`, with its context and its view's injector), else to the application's free ones.
     */
    private destroy(slot: Slot<C>, keep = true): void {
        slot.bound?.destroy();
        slot.view.destroy();
        if (keep && this.pool.length < (this.options.pool ?? 0)) {
            const { ref, box, fields, viewInjector } = slot;
            this.pool.push({ ref, box, fields, viewInjector });
        } else this.release(slot);
    }

    /**
     * A root view with no view in it goes to the application's free ones while they have room and
     * a chart is alive. It stays attached: a check passes it by (detaching a root view takes its
     * host out of the DOM).
     */
    private release({ ref, box }: Bare): void {
        const env = this.environmentInjector;
        if (!live.get(env)) {
            ref.destroy();
            return;
        }
        let bare = free.get(env);
        if (!bare) {
            const list: Bare[] = [];
            try {
                // an injector destroyed while the app runs (a route's) takes its free roots
                env.get(DestroyRef).onDestroy(() => {
                    for (const { ref } of list.splice(0)) ref.destroy();
                    free.delete(env);
                });
            } catch {
                // being destroyed itself (the app's teardown): nothing is kept
                ref.destroy();
                return;
            }
            bare = list;
            free.set(env, list);
        }
        if (bare.length < FREE) bare.push({ ref, box });
        else ref.destroy();
    }

    /**
     * A root view for an entity: one of the collection's pool (its context set to the entity's),
     * a free one, or a new one.
     */
    private root(context: C): Root<C> {
        const pooled = this.pool.pop();
        if (pooled) {
            pooled.fields.update(context);
            return pooled;
        }
        const { ref, box } =
            free.get(this.environmentInjector)?.pop() ?? this.bare();
        const fields = signalContext(context);
        const viewInjector = this.options.injectorOf?.(
            fields,
            this.elementInjector,
        );
        return { ref, box, fields, viewInjector };
    }

    /** A new root view: its host and the view next to it stay out of the document. */
    private bare(): Bare {
        const box = this.anchor.ownerDocument.createElement("div");
        const host = this.anchor.ownerDocument.createElement("gantt-slot");
        // `appendChild`: a server render's DOM (Domino) has no `append`
        box.appendChild(host);
        // no element injector: a free root view serves any part (its view's injector is the
        // template's)
        const ref = createComponent(GanttSlot, {
            environmentInjector: this.environmentInjector,
            hostElement: host,
        });
        this.app.attachView(ref.hostView);
        return { ref, box };
    }

    private create(context: C): Slot<C> {
        const { ref, box, fields, viewInjector } = this.root(context);
        const view = ref.instance.container.createEmbeddedView(
            this.template as unknown as TemplateRef<SignalContext<C> & C>,
            fields,
            viewInjector ? { injector: viewInjector } : undefined,
        );
        ref.changeDetectorRef.markForCheck();
        const element = this.options.bind
            ? (view.rootNodes as Node[]).find(
                  (node): node is HTMLElement => node.nodeType === 1,
              )
            : undefined;
        const bound =
            element &&
            this.options.bind?.(element, fields, this.elementInjector);
        return { ref, box, fields, viewInjector, view, bound };
    }
}
