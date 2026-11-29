// `selection()`'s controlled root prop (React's `selected` / `onSelectedChange`, Vue's
// `v-model:selected`), on the root's element: a two-way `[(selected)]`, an input and its
// `selectedChange` output. A directive of this entry, so it compiles only where the app imports
// the selection entry; without `selection()` in the model's features it warns once and does
// nothing.
import { Directive, effect, input, output, untracked } from "@angular/core";
import {
    injectGanttContext,
    sameValue,
} from "@fragiola/gantt-angular/internal";

/**
 * `<div ganttRoot [features]="features" [(selected)]="selected">`: a new list runs
 * `selection.set`; every change of the model's selection is told by `selectedChange` (a list the
 * app gave back runs nothing).
 */
@Directive({
    selector: "[ganttRoot][selected], [ganttRoot][selectedChange]",
    exportAs: "ganttSelection",
})
export class GanttSelectionRootDirective {
    /** controlled selection (`[(selected)]`): a new list runs `selection.set` */
    readonly selected = input<readonly string[] | undefined>(undefined);
    /** the selected task ids, after every change */
    readonly selectedChange = output<readonly string[]>();

    constructor() {
        const context = injectGanttContext("[selected]");
        const installed = () => context.commands().has("selection.set");
        effect(() => {
            if (installed()) return;
            untracked(() =>
                context.warn(
                    "[(selected)] needs the selection feature (`selection()` in the model's features): it does nothing",
                ),
            );
        });
        // the controlled list, before the first render and on every change
        effect(() => {
            const selected = this.selected();
            const model = context.model();
            if (!selected || !installed()) return;
            untracked(() => {
                if (!sameValue(selected, model.get("selected-task-ids")))
                    model.run("selection.set", { taskIds: [...selected] });
            });
        });
        // the model's changes, once rendered in a browser
        effect((onCleanup) => {
            if (!context.rendered() || !installed()) return;
            const model = context.model();
            untracked(() => {
                let was = model.get("selected-task-ids");
                onCleanup(
                    model.subscribe(() => {
                        const next = model.get("selected-task-ids");
                        if (next === was) return;
                        was = next;
                        this.selectedChange.emit(next);
                    }),
                );
            });
        });
    }
}
