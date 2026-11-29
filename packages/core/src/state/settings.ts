// The settings with their defaults (D3), resolved once per settings object.
import type { GanttRange, GanttSettings } from "../document/types";
import type { ScaleRow } from "../scale/cells";

/** The settings every reader needs, defaults filled in. */
export interface ResolvedSettings {
    readonly timeZone: string;
    readonly locale: string;
    readonly firstDayOfWeek: number;
    readonly scales: readonly ScaleRow[];
    readonly cellWidth: number;
    readonly rowHeight: number;
    readonly snap: ScaleRow;
    readonly readonly: boolean;
    readonly range?: GanttRange;
}

const DEFAULT_SCALES: readonly ScaleRow[] = [
    { unit: "month", step: 1 },
    { unit: "day", step: 1 },
];

const resolved = new WeakMap<GanttSettings, ResolvedSettings>();

/** The settings resolved, memoised on the settings object. */
export function resolveSettings(settings: GanttSettings): ResolvedSettings {
    let r = resolved.get(settings);
    if (!r) {
        const scales = settings.scales?.length
            ? settings.scales
            : DEFAULT_SCALES;
        r = {
            timeZone: settings.timeZone ?? "UTC",
            locale: settings.locale ?? "en-US",
            firstDayOfWeek: settings.firstDayOfWeek ?? 1,
            scales,
            cellWidth: settings.cellWidth ?? 40,
            rowHeight: settings.rowHeight ?? 36,
            snap: settings.snap ?? (scales[scales.length - 1] as ScaleRow),
            readonly: settings.readonly === true,
            ...(settings.range ? { range: settings.range } : {}),
        };
        resolved.set(settings, r);
    }
    return r;
}
