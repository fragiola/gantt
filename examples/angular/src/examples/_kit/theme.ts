// The theme's row height density, handed to the model: a row's height is the model's
// (`settings.rowHeight`, the engine places the rows), so the theme's `--gt-row-height` token is read
// from the page and set, before the chart renders and whenever the example theme changes
// (`data-example-theme` on <body>). App code: an app with one look just writes its `rowHeight`.
// The Angular edition of examples/react's `_kit/theme.ts` (an injection function for its hook).
import { DestroyRef, inject } from "@angular/core";
import type {
    GanttFeatures,
    GanttModel,
    GanttTypes,
} from "@fragiola/gantt-angular";

/**
 * Keeps the model's row height on the theme's `--gt-row-height` (whole pixels). Call it in an
 * injection context (a field initializer or the constructor of the example's component).
 */
export function injectThemeRowHeight<
    T extends GanttTypes,
    F extends GanttFeatures,
>(model: GanttModel<T, F>): void {
    const m = model as unknown as GanttModel;
    const apply = () => {
        const value = Number.parseInt(
            getComputedStyle(document.body).getPropertyValue("--gt-row-height"),
            10,
        );
        if (value > 0 && value !== m.get("row-height")) {
            m.run("settings.set", { settings: { rowHeight: value } });
        }
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.body, {
        attributes: true,
        attributeFilter: ["data-example-theme"],
    });
    inject(DestroyRef).onDestroy(() => observer.disconnect());
}
