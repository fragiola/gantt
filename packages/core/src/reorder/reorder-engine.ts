// The engine part of `reorder()` (D22): a row dragged by a list cell shows a drop indicator
// (before, after, or inside a summary: engine state `drop-indicator`, refused when `model.can`
// refuses), and its drop runs one `task.reorder`. Alt+Up/Down move a focused row among its
// siblings, Alt+Right/Left indent and outdent it.
import { useGestures } from "../engine/gestures";
import type {
    ContentPoint,
    EngineContribution,
    EngineKit,
} from "../engine/types";
import type { DropIndicator } from "../features/types";
import { freeze } from "../state/state";

export function reorderEngine(kit: EngineKit): EngineContribution {
    useGestures(kit);
    const m = kit.model;
    let indicator: DropIndicator | undefined;
    let payload:
        | { taskId: string; to: { parentId?: string; index: number } }
        | undefined;
    /** The indicator and the reorder of dropping `taskId` at a content point. */
    const aim = (taskId: string, p: ContentPoint) => {
        const rows = m.get("rows");
        const row = Math.max(0, Math.min(rows.length - 1, p.row));
        const targetId = rows[row]?.taskId;
        const target = targetId
            ? m.get("task-by", { id: targetId })
            : undefined;
        if (!target || !targetId) return;
        const f = p.y / m.get("row-height") - row;
        const position: DropIndicator["position"] =
            target.type === "summary" && f > 0.25 && f < 0.75
                ? "inside"
                : f < 0.5
                  ? "before"
                  : "after";
        const parentId = position === "inside" ? targetId : target.parentId;
        const siblings = m
            .get(
                "children-by",
                parentId === undefined ? {} : { taskId: parentId },
            )
            .filter((id) => id !== taskId);
        const index =
            position === "inside"
                ? siblings.length
                : siblings.indexOf(targetId) + (position === "after" ? 1 : 0);
        payload = {
            taskId,
            to: { ...(parentId === undefined ? {} : { parentId }), index },
        };
        indicator = freeze({
            taskId,
            targetId,
            position,
            row,
            refused: targetId === taskId || !m.can("task.reorder", payload),
        });
        kit.changed({ preview: true, tasks: [] });
    };
    const close = (drop: boolean) => {
        const go =
            drop && indicator && !indicator.refused ? payload : undefined;
        indicator = undefined;
        payload = undefined;
        kit.changed({ preview: true, tasks: [] });
        if (go) m.run("task.reorder", go);
    };
    return {
        get: { "drop-indicator": () => indicator },
        press(event, target) {
            const { taskId, part } = target;
            if (part !== "cell" || !taskId || event.button !== 0)
                return undefined;
            return {
                move: (p) => aim(taskId, p),
                end(p) {
                    aim(taskId, p);
                    close(true);
                },
                cancel: () => close(false),
            };
        },
        keydown(event) {
            const focus = kit.focus();
            if (!event.altKey || event.shiftKey || !focus) return false;
            const taskId = focus.taskId;
            const task = m.get("task-by", { id: taskId });
            if (!task) return false;
            const key = event.key;
            if (key === "ArrowUp" || key === "ArrowDown") {
                const siblings = m.get(
                    "children-by",
                    task.parentId === undefined
                        ? {}
                        : { taskId: task.parentId },
                );
                const index =
                    siblings.indexOf(taskId) + (key === "ArrowUp" ? -1 : 1);
                if (index >= 0 && index < siblings.length) {
                    m.run("task.reorder", {
                        taskId,
                        to: {
                            ...(task.parentId === undefined
                                ? {}
                                : { parentId: task.parentId }),
                            index,
                        },
                    });
                }
            } else if (key === "ArrowRight" || key === "ArrowLeft") {
                m.run(
                    (key === "ArrowRight") !== kit.rtl()
                        ? "task.indent"
                        : "task.outdent",
                    { taskId },
                );
            } else return false;
            kit.setFocus(taskId);
            return true;
        },
    };
}
