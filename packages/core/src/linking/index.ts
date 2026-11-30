// @fragiola/gantt/linking: `linking()` (D16). Draws a link from a bar's `link-handle` part
// (`data-end="start|finish"`) to another bar (its handle or its body, which takes the nearer end):
// the two ends give the link's type. By keyboard, Enter on a focused bar starts from its finish
// (or from a focused handle's end), Up/Down pick the target row, Left/Right its end, Enter creates
// the link, Escape cancels. The preview is engine state (`link-preview`), and `model.can("link.add")`
// marks a refused target; the drop runs one `link.add`.

import type { LinkType } from "../document/types";
import { useGestures } from "../engine/gestures";
import type {
    ContentPoint,
    EngineContribution,
    EngineKit,
} from "../engine/types";
import { defineFeature, type GanttFeature } from "../features/define-feature";
import type { LinkPreview } from "../features/types";
import { type LogicalPoint, routeOf } from "../layout/link-path";
import { freeze } from "../state/state";

type End = "start" | "finish";

/** The linking feature. */
export function linking(): GanttFeature<"linking"> {
    return defineFeature({ name: "linking", engine: linkingEngine });
}

function linkingEngine(kit: EngineKit): EngineContribution {
    useGestures(kit);
    const m = kit.model;
    let preview: LinkPreview | undefined;
    let keyboard = false;
    const bar = (taskId: string) => m.get("bar-by", { taskId });
    const endOf = (taskId: string, end: End): LogicalPoint | undefined => {
        const b = bar(taskId);
        const h = m.get("row-height");
        return (
            b && {
                inline: b.inlineStart + (end === "finish" ? b.width : 0),
                block: b.row * h + h / 2,
            }
        );
    };
    const payload = (p: LinkPreview) => ({
        link: {
            fromTaskId: p.fromTaskId,
            toTaskId: p.toTaskId as string,
            type: `${p.fromEnd}-to-${p.toEnd}` as LinkType,
        },
    });
    /** The preview from `fromTaskId`'s end to a target's end, or to a loose point. */
    const show = (
        fromTaskId: string,
        fromEnd: End,
        toTaskId?: string,
        toEnd?: End,
        loose?: LogicalPoint,
    ) => {
        const from = bar(fromTaskId);
        const to = toTaskId ? bar(toTaskId) : undefined;
        const start = endOf(fromTaskId, fromEnd);
        if (!from || !start) return;
        const target =
            to && toEnd && toTaskId !== fromTaskId && to.kind !== "summary"
                ? { toTaskId: toTaskId as string, toEnd }
                : undefined;
        const next: LinkPreview = {
            fromTaskId,
            fromEnd,
            ...target,
            points:
                target && to
                    ? routeOf(
                          `${fromEnd}-to-${toEnd}` as LinkType,
                          from,
                          to,
                          m.get("row-height"),
                      )
                    : [start, loose ?? start],
            refused: false,
        };
        preview = freeze({
            ...next,
            refused: !!target && !m.can("link.add", payload(next)),
        });
        kit.changed({ preview: true, tasks: [] });
    };
    const close = (create: boolean) => {
        const was = preview;
        preview = undefined;
        keyboard = false;
        kit.changed({ preview: true, tasks: [] });
        if (create && was?.toTaskId && !was.refused) {
            const result = m.run("link.add", payload(was));
            if (result.ok)
                kit.emit({
                    type: "announce",
                    kind: "link",
                    linkId: result.value.id,
                    taskId: was.toTaskId,
                });
        }
    };
    /** The target under a content point: its row's task, and the end nearer the pointer. */
    const aim = (fromTaskId: string, fromEnd: End, p: ContentPoint) => {
        const taskId = m.get("rows")[p.row]?.taskId;
        const b = taskId ? bar(taskId) : undefined;
        show(
            fromTaskId,
            fromEnd,
            b ? taskId : undefined,
            b && (b.width === 0 || p.x < b.inlineStart + b.width / 2)
                ? "start"
                : "finish",
            { inline: p.x, block: p.y },
        );
    };
    return {
        get: { "link-preview": () => preview },
        press(event, target) {
            const { taskId, part, edge } = target;
            if (part !== "link-handle" || !taskId || event.button !== 0)
                return undefined;
            const end: End = edge === "start" ? "start" : "finish";
            return {
                move: (p) => aim(taskId, end, p),
                end(p) {
                    aim(taskId, end, p);
                    close(true);
                },
                cancel: () => close(false),
            };
        },
        guardKeydown(event) {
            if (!keyboard || !preview) return false;
            const { key } = event;
            const ids = m.get("rows").map((row) => row.taskId);
            const at = ids.indexOf(preview.toTaskId ?? preview.fromTaskId);
            if (key === "Enter") close(true);
            else if (key === "Escape" || key === "Tab") close(false);
            else if (key === "ArrowDown" || key === "ArrowUp") {
                for (
                    let i = at + (key === "ArrowDown" ? 1 : -1);
                    i >= 0 && i < ids.length;
                    i += key === "ArrowDown" ? 1 : -1
                ) {
                    const id = ids[i] as string;
                    if (
                        id !== preview.fromTaskId &&
                        bar(id)?.kind !== "summary"
                    ) {
                        show(
                            preview.fromTaskId,
                            preview.fromEnd,
                            id,
                            preview.toEnd ?? "start",
                        );
                        break;
                    }
                }
            } else if (
                (key === "ArrowLeft" || key === "ArrowRight") &&
                preview.toTaskId
            ) {
                show(
                    preview.fromTaskId,
                    preview.fromEnd,
                    preview.toTaskId,
                    (key === "ArrowRight") !== kit.rtl() ? "finish" : "start",
                );
            }
            return true;
        },
        keydown(event) {
            const focus = kit.focus();
            if (
                event.key !== "Enter" ||
                !focus ||
                focus.column !== kit.columns()
            )
                return false;
            const handle = kit.root()?.ownerDocument.activeElement;
            const end =
                handle?.getAttribute("data-end") === "start"
                    ? "start"
                    : "finish";
            if (!bar(focus.taskId)) return false;
            keyboard = true;
            show(focus.taskId, end);
            return true;
        },
    };
}
