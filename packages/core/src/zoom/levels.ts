// The zoom levels' arithmetic (D17), shared by the model's commands and the wheel: a step multiplies
// the cell width, kept an integer that moves by at least a pixel; past a level's bound the next
// level (finer, or coarser) takes over at its own bound.
import type { ZoomLevel } from "../features/types";

/** A zoom state: a level and its cell width. */
export interface ZoomState {
    readonly level: number;
    readonly cellWidth: number;
}

/** The zoom state `factor` times wider (a factor below 1 zooms out). */
export function zoomBy(
    levels: readonly ZoomLevel[],
    state: ZoomState,
    factor: number,
): ZoomState {
    const level = levels[state.level];
    if (!level || factor === 1) return state;
    const width = Math.round(state.cellWidth * factor);
    const next =
        factor > 1
            ? Math.max(state.cellWidth + 1, width)
            : Math.min(state.cellWidth - 1, width);
    if (next > level.maxCellWidth) {
        const finer = levels[state.level + 1];
        return finer
            ? { level: state.level + 1, cellWidth: finer.minCellWidth }
            : { level: state.level, cellWidth: level.maxCellWidth };
    }
    if (next < level.minCellWidth) {
        const coarser = levels[state.level - 1];
        return coarser
            ? { level: state.level - 1, cellWidth: coarser.maxCellWidth }
            : { level: state.level, cellWidth: level.minCellWidth };
    }
    return { level: state.level, cellWidth: next };
}
