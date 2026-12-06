// The engine part of `selection()` (D23): a click selects the task (Ctrl/Cmd toggles it, Shift
// selects the visible rows from the anchor), Space toggles the focused row, Shift+Up/Down extend
// the selection while the focus moves.
import type { EngineContribution, EngineKit } from "../engine/types";

/** The selection's engine part. */
export function selectionEngine(
    kit: EngineKit,
    multiple: boolean,
): EngineContribution {
    const m = kit.model;
    let anchor: string | undefined;
    const selected = () => (m.state.selection as readonly string[]) ?? [];
    const set = (taskIds: readonly string[]) =>
        m.run("selection.set" as never, { taskIds } as never);
    /** The visible rows' ids from the anchor to `taskId`, which is the anchor when the anchor has no row any more. */
    const range = (taskId: string) => {
        const ids = m.get("rows").map((row) => row.taskId);
        const b = ids.indexOf(taskId);
        let a = ids.indexOf(anchor ?? taskId);
        if (a < 0) {
            anchor = taskId;
            a = b;
        }
        return ids.slice(Math.min(a, b), Math.max(a, b) + 1);
    };
    const toggle = (taskId: string) => {
        anchor = taskId;
        const list = selected();
        set(
            list.includes(taskId)
                ? list.filter((id) => id !== taskId)
                : multiple
                  ? [...list, taskId]
                  : [taskId],
        );
    };
    return {
        tap(event, target) {
            const id = target.taskId;
            if (!id || target.part === "link") return;
            if (multiple && event.shiftKey && anchor) set(range(id));
            else if (event.ctrlKey || event.metaKey) toggle(id);
            else {
                anchor = id;
                set([id]);
            }
        },
        keydown(event) {
            const focus = kit.focus();
            if (!focus || event.altKey) return false;
            if (event.key === " " && focus.column < kit.columns()) {
                toggle(focus.taskId);
                return true;
            }
            if (
                multiple &&
                event.shiftKey &&
                (event.key === "ArrowDown" || event.key === "ArrowUp")
            ) {
                const ids = m.get("rows").map((row) => row.taskId);
                const next =
                    ids[
                        ids.indexOf(focus.taskId) +
                            (event.key === "ArrowDown" ? 1 : -1)
                    ];
                if (!next) return true;
                anchor ??= focus.taskId;
                kit.setFocus(next);
                set(range(next));
                return true;
            }
            return false;
        },
    };
}
