// @fragiola/gantt/zoom: `zoom()` (D17). The zoom is model state (D6): a level of `levels` (its
// scales) and a cell width within its bounds, so an assistant can zoom without a screen.
// `zoom.set` picks a level, `zoom.in` and `zoom.out` step it (a level switches past its bounds);
// the scales and the cell width every layout reads are the zoom's. Its engine part zooms on
// Ctrl/Cmd+wheel and trackpad pinch, anchored at the pointer's time.
import { defineCommand, fail, ok } from "../commands/define";
import type { CommandResult } from "../commands/types";
import { defineFeature, type GanttFeature } from "../features/define-feature";
import type { ZoomLevel } from "../features/types";
import type { ScaleRow } from "../scale/cells";
import { INTEGER, obj, VALUE } from "../schema/fragments";
import { freeze } from "../state/state";
import { type ZoomState, zoomBy } from "./levels";
import { zoomEngine } from "./zoom-engine";

/** Options of {@link zoom}. */
export interface ZoomOptions {
    /** the levels, from the coarsest to the finest */
    readonly levels?: readonly ZoomLevel[];
    /** the level to start at (default the first that holds the settings' cell width, else 0) */
    readonly level?: number;
}

/** Days over months, weeks over months, months over years: three levels to start from. */
export const DEFAULT_LEVELS: readonly ZoomLevel[] = [
    {
        scales: [
            { unit: "year", step: 1 },
            { unit: "month", step: 1 },
        ],
        cellWidth: 60,
        minCellWidth: 30,
        maxCellWidth: 120,
    },
    {
        scales: [
            { unit: "month", step: 1 },
            { unit: "week", step: 1 },
        ],
        cellWidth: 60,
        minCellWidth: 30,
        maxCellWidth: 120,
    },
    {
        scales: [
            { unit: "month", step: 1 },
            { unit: "day", step: 1 },
        ],
        cellWidth: 30,
        minCellWidth: 16,
        maxCellWidth: 120,
    },
];

const STATE = obj({ level: INTEGER, cellWidth: INTEGER }, [
    "level",
    "cellWidth",
]);

/** The zoom feature. */
export function zoom(options: ZoomOptions = {}): GanttFeature<"zoom"> {
    const levels = options.levels ?? DEFAULT_LEVELS;
    /** Sets the zoom state, or refuses a level that does not exist. */
    const set = (
        d: { slices: Record<string, unknown>; slice<V>(name: string): V },
        next: ZoomState,
    ): CommandResult => {
        const level = levels[next.level];
        if (!level) return fail("invalid_payload", "is not a level", "/level");
        const cellWidth = Math.max(
            level.minCellWidth,
            Math.min(level.maxCellWidth, Math.round(next.cellWidth)),
        );
        const now = d.slice<ZoomState>("zoom");
        // the zoom it already has (a wheel frame at a bound) is kept: nothing commits
        if (now.level === next.level && now.cellWidth === cellWidth)
            return ok(now);
        const state = freeze({ level: next.level, cellWidth });
        d.slices.zoom = state;
        return ok(state);
    };
    const step = (name: "zoom.in" | "zoom.out", factor: number) =>
        defineCommand({
            name,
            description: `Zooms ${name === "zoom.in" ? "in" : "out"} one step (anchor: the date the view keeps in place).`,
            payloadSchema: obj({ anchor: VALUE }),
            resultSchema: STATE,
            reduce: (_: { readonly anchor?: string }, { d }) =>
                set(d, zoomBy(levels, d.slice<ZoomState>("zoom"), factor)),
        });
    return defineFeature({
        name: "zoom",
        init(state) {
            const width = state.settings.cellWidth;
            const found = levels.findIndex(
                (level) =>
                    width !== undefined &&
                    width >= level.minCellWidth &&
                    width <= level.maxCellWidth,
            );
            const level = levels[options.level ?? -1]
                ? (options.level as number)
                : Math.max(found, 0);
            const at = levels[level] as ZoomLevel;
            return freeze({
                level,
                // a cell width set at load is kept when its level holds it (E24)
                cellWidth:
                    width !== undefined &&
                    width >= at.minCellWidth &&
                    width <= at.maxCellWidth
                        ? width
                        : at.cellWidth,
            });
        },
        commands: [
            defineCommand({
                name: "zoom.set",
                description:
                    "Sets the zoom level (its scales), and optionally its cell width within the level's bounds.",
                payloadSchema: obj(
                    {
                        level: { type: "integer", minimum: 0 },
                        cellWidth: INTEGER,
                    },
                    ["level"],
                ),
                resultSchema: STATE,
                reduce: (
                    {
                        level,
                        cellWidth,
                    }: { readonly level: number; readonly cellWidth?: number },
                    { d },
                ) =>
                    set(d, {
                        level,
                        cellWidth: cellWidth ?? levels[level]?.cellWidth ?? 0,
                    }),
            }),
            step("zoom.in", 1.25),
            step("zoom.out", 0.8),
        ],
        get: {
            "zoom-level": (state) => state.zoom,
            "zoom-levels": () => levels,
        },
        layout(state) {
            const z = state.zoom as ZoomState;
            const level = levels[z.level];
            return (
                level && {
                    scales: level.scales as readonly ScaleRow[],
                    cellWidth: z.cellWidth,
                }
            );
        },
        engine: (kit) => zoomEngine(kit, levels),
    });
}
