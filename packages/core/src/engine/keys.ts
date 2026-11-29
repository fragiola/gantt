// The treegrid's keys (D12, APG treegrid): where the roving focus goes for a key, as pure
// arithmetic over the visible rows. One tab stop; Up/Down rows, Home/End the row's first and last
// cell, Ctrl+Home/End the first and last row, PageUp/PageDown a page, Right expands a collapsed
// summary or moves into the cells, Left collapses it or goes to the parent, from the list's last
// cell Right enters the timeline cell.
import type { Row } from "../state/derived";
import type { Focus } from "./types";

/** What a key does: a new focus, an expand change, or nothing (`undefined`). */
export type KeyMove =
    | { readonly focus: Focus }
    | { readonly expand: string; readonly expanded: boolean };

/** The move of `key` from `focus` (columns `0..last`, `last` the timeline cell). */
export function keyMove(
    key: string,
    ctrl: boolean,
    focus: Focus,
    rows: readonly Row[],
    index: number,
    last: number,
    page: number,
    expanded: (taskId: string) => boolean,
): KeyMove | undefined {
    const at = (i: number, column = focus.column) => {
        const row = rows[Math.max(0, Math.min(rows.length - 1, i))];
        return row ? { focus: { taskId: row.taskId, column } } : undefined;
    };
    const row = rows[index];
    switch (key) {
        case "ArrowDown":
            return at(index + 1);
        case "ArrowUp":
            return at(index - 1);
        case "PageDown":
            return at(index + page);
        case "PageUp":
            return at(index - page);
        case "Home":
            return ctrl ? at(0) : at(index, 0);
        case "End":
            return ctrl ? at(rows.length - 1) : at(index, last);
        case "ArrowRight":
            if (
                focus.column === 0 &&
                row?.expandable &&
                !expanded(row.taskId)
            ) {
                return { expand: row.taskId, expanded: true };
            }
            return at(index, Math.min(last, focus.column + 1));
        case "ArrowLeft":
            if (focus.column > 0) return at(index, focus.column - 1);
            if (row?.expandable && expanded(row.taskId)) {
                return { expand: row.taskId, expanded: false };
            }
            for (let i = index - 1; i >= 0; i--) {
                if ((rows[i]?.level ?? 0) < (row?.level ?? 0)) return at(i, 0);
            }
            return undefined;
    }
    return undefined;
}
