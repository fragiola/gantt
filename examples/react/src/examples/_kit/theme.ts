// The theme's row height density, handed to the model: a row's height is the model's
// (`settings.rowHeight`, the engine places the rows), so the theme's `--gt-row-height` token is read
// from the page and set, at mount and whenever the example theme changes (`data-example-theme` on
// <body>). App code: an app with one look just writes its `rowHeight`.
import type {
    GanttFeatures,
    GanttModel,
    GanttTypes,
} from "@fragiola/gantt-react";
import { useLayoutEffect } from "react";

/** Keeps the model's row height on the theme's `--gt-row-height` (whole pixels). */
export function useThemeRowHeight<
    T extends GanttTypes,
    F extends GanttFeatures,
>(model: GanttModel<T, F>): void {
    useLayoutEffect(() => {
        const m = model as unknown as GanttModel;
        const apply = () => {
            const value = Number.parseInt(
                getComputedStyle(document.body).getPropertyValue(
                    "--gt-row-height",
                ),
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
        return () => observer.disconnect();
    }, [model]);
}
