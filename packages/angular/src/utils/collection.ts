// A collection part's template (`<ng-template ganttRowsItem let-task>`, React's children function,
// Vue's scoped slot): one view per entity, keyed, each a root view of its own (`SlotViews`), its
// context the layout's objects. The core keeps a scale cell, a row and a task the same object
// while it does not change, so one `task.update` renders again only that row's view; the views are
// checked again whenever the template they are in is (Angular checks a view made from an app's
// template with that template), so app state a template reads is never stale. A view leaving the
// window keeps its root view, pooled for one entering (`SlotViews`' pool). From Calendar (fragiola/calendar,
// packages/angular/src/lib/utils/collection.ts), same author and licence, with a view's injector.
import {
    effect,
    type Injector,
    inject,
    type ProviderToken,
    TemplateRef,
    ViewContainerRef,
} from "@angular/core";
import {
    onDestroy,
    type SignalContext,
    SlotViews,
    type ViewItem,
} from "@fragiola/gantt-angular/internal";

/** How many root views a collection keeps for the entities entering its window. */
const POOL = 64;

/** The views of the template directive being created, synced with `items` (call it in its constructor). */
export function bindCollection<C extends object>(
    items: () => readonly ViewItem<C>[],
    injectorOf?: (context: SignalContext<C> & C, parent: Injector) => Injector,
): void {
    const anchor = inject(ViewContainerRef).element.nativeElement as Comment;
    const views = new SlotViews<C>(
        anchor,
        inject<TemplateRef<C>>(TemplateRef),
        { pool: POOL, ...(injectorOf && { injectorOf }) },
    );
    effect(() => views.sync(items()));
    onDestroy(() => views.clear());
}

/** The enclosing directive a template directive renders for, or the error naming where it belongs. */
export function injectParent<D>(
    type: ProviderToken<D>,
    part: string,
    inside: string,
): D {
    const parent = inject(type, { optional: true });
    if (!parent) throw new Error(`${part} must be used inside ${inside}`);
    return parent;
}
