// @fragiola/gantt/drag: `drag()` (D15). Moves a bar, resizes it from its start or its end (a
// `resize-handle` part with `data-edge`), and sets its progress (a `progress-handle` part), by
// pointer and by keyboard. While dragging the model is not changed: the preview is engine state
// (`drag-preview`: the bar, its links' paths, its ancestors' spans), and the drop runs one command.
// Times snap to `settings.snap` (to working time with `workingTime()`).
import { nextOf, snapTo, startOf } from "../dates/units";
import { formatValue, isDay } from "../dates/values";
import { useGestures } from "../engine/gestures";
import type { EngineContribution, EngineKit } from "../engine/types";
import { defineFeature, type GanttFeature } from "../features/define-feature";
import type { DragPreview, PreviewSpan } from "../features/types";
import { routeOf } from "../layout/link-path";
import { xOf } from "../scale/axis";
import { freeze } from "../state/state";

/** Options of {@link drag}. */
export interface DragOptions {
    /** the long press that starts a touch drag, in milliseconds (default 500) */
    readonly longPressDelay?: number;
}

type Mode = DragPreview["mode"];

/** The drag feature. */
export function drag(options: DragOptions = {}): GanttFeature<"drag"> {
    return defineFeature({
        name: "drag",
        engine: (kit) => dragEngine(kit, options.longPressDelay),
    });
}

function dragEngine(kit: EngineKit, longPress?: number): EngineContribution {
    useGestures(kit, longPress);
    const m = kit.model;
    let preview: DragPreview | undefined;
    let run: (() => void) | undefined;
    /** Tells the adapters: the preview changed, touching its tasks' parts and `was`'s. */
    const changed = (was: DragPreview | undefined) => {
        const tasks: string[] = [];
        for (const p of [was, preview])
            if (p) tasks.push(p.taskId, ...p.ancestors.map((a) => a.taskId));
        kit.changed({ preview: true, tasks });
    };
    const settings = () => m.get("settings");
    const snap = (t: number) => {
        const { snap: s, firstDayOfWeek } = settings();
        return snapTo(t, s.unit, s.step, firstDayOfWeek);
    };
    const span = (taskId: string, start: number, end: number): PreviewSpan => {
        const a = kit.axis();
        const inlineStart = xOf(a, start);
        return {
            taskId,
            start,
            end,
            inlineStart,
            width: xOf(a, end) - inlineStart,
        };
    };

    /** The preview of `taskId` at `[start, end)` (or `progress`), and the one command its drop runs. */
    const show = (
        taskId: string,
        mode: Mode,
        start: number,
        end: number,
        progress: number,
        grabbed: boolean,
    ) => {
        const task = m.get("task-by", { id: taskId });
        const own = m.get("task-span-by", { taskId });
        if (!task || !own) return;
        const zone = settings().timeZone;
        const value = (t: number, of?: string) =>
            formatValue(t, zone, isDay(of ?? task.start ?? ""));
        const both =
            mode !== "progress" &&
            task.type !== "milestone" &&
            start !== own.start &&
            end !== own.end &&
            end - start !== own.end - own.start;
        // a keyboard drag that moved and resized drops both, as one step
        const [command, payload] =
            mode === "progress"
                ? (["task.set-progress", { taskId, progress }] as const)
                : both
                  ? ([
                        "batch",
                        {
                            // the edge that moves away from the other first, so the span never inverts
                            commands: [
                                {
                                    command: "task.resize",
                                    payload: {
                                        taskId,
                                        edge: "start",
                                        to: value(start),
                                    },
                                },
                                {
                                    command: "task.resize",
                                    payload: {
                                        taskId,
                                        edge: "end",
                                        to: value(end, task.end),
                                    },
                                },
                            ][start > own.start ? "reverse" : "slice"](),
                        },
                    ] as const)
                  : mode === "move"
                    ? (["task.move", { taskId, start: value(start) }] as const)
                    : ([
                          "task.resize",
                          {
                              taskId,
                              edge: mode,
                              to: value(
                                  mode === "start" ? start : end,
                                  mode === "end" ? task.end : task.start,
                              ),
                          },
                      ] as const);
        const bar = span(taskId, start, end);
        const row = m.get("row-index-by", { taskId });
        const h = m.get("row-height");
        // the links of the dragged task, routed from its previewed bar
        const links = m.get("task-links-by", { taskId }).flatMap((l) => {
            const other = m.get("bar-by", {
                taskId: l.fromTaskId === taskId ? l.toTaskId : l.fromTaskId,
            });
            if (!other) return [];
            const self = { ...bar, row };
            const [a, b] =
                l.fromTaskId === taskId ? [self, other] : [other, self];
            return [{ linkId: l.id, points: routeOf(l.type, a, b, h) }];
        });
        // the ancestors' spans with the dragged task (or subtree) at its new place
        const ancestors: PreviewSpan[] = [];
        let child = { id: taskId, start, end };
        for (
            let p = task.parentId;
            p;
            p = m.get("task-by", { id: p })?.parentId
        ) {
            let lo = child.start;
            let hi = child.end;
            for (const id of m.get("children-by", { taskId: p })) {
                const s =
                    id === child.id
                        ? undefined
                        : m.get("task-span-by", { taskId: id });
                if (s) {
                    lo = Math.min(lo, s.start);
                    hi = Math.max(hi, s.end);
                }
            }
            ancestors.push(span(p, lo, hi));
            child = { id: p, start: lo, end: hi };
        }
        const unchanged =
            start === own.start &&
            end === own.end &&
            (mode !== "progress" || progress === task.progress);
        const was = preview;
        preview = freeze({
            taskId,
            mode,
            start: value(start),
            ...(task.type === "milestone" ? {} : { end: value(end, task.end) }),
            ...(mode === "progress" ? { progress } : {}),
            bar,
            links,
            ancestors,
            refused: !unchanged && !m.can(command, payload as never),
            grabbed,
        });
        run = unchanged ? undefined : () => m.run(command, payload as never);
        changed(was);
    };
    /** The candidate span of a move or a resize by `delta` (axis ms) from `[s, e)`. */
    const shifted = (
        mode: Mode,
        s: number,
        e: number,
        delta: number,
    ): [number, number] => {
        const time = kit.time();
        if (mode === "move") {
            const start = time.startAt(snap(s + delta));
            return [start, time.moveEnd(s, e, start)];
        }
        if (mode === "start") return [Math.min(snap(s + delta), e - 1), e];
        return [s, Math.max(snap(e + delta), s + 1)];
    };
    const drop = () => {
        const go = preview && !preview.refused ? run : undefined;
        const was = preview;
        preview = undefined;
        run = undefined;
        go?.();
        changed(was);
        if (was?.grabbed)
            kit.emit({
                type: "announce",
                kind: go ? "drop" : "cancel",
                taskId: was.taskId,
                start: was.start,
                ...(was.end ? { end: was.end } : {}),
            });
    };
    const cancel = () => {
        const was = preview;
        preview = undefined;
        run = undefined;
        changed(was);
        if (was?.grabbed)
            kit.emit({ type: "announce", kind: "cancel", taskId: was.taskId });
    };

    return {
        get: { "drag-preview": () => preview },
        press(event, target) {
            const { taskId, part } = target;
            if (!taskId || event.button !== 0) return undefined;
            const mode: Mode | undefined =
                part === "bar"
                    ? "move"
                    : part === "resize-handle"
                      ? target.edge === "start"
                          ? "start"
                          : "end"
                      : part === "progress-handle"
                        ? "progress"
                        : undefined;
            const own = mode && m.get("task-span-by", { taskId });
            if (!mode || !own) return undefined;
            const from = kit.point(event.clientX, event.clientY);
            const task = m.get("task-by", { id: taskId });
            return {
                move(p) {
                    if (mode === "progress") {
                        const bar = span(taskId, own.start, own.end);
                        const ratio = bar.width
                            ? (p.x - bar.inlineStart) / bar.width
                            : 0;
                        show(
                            taskId,
                            mode,
                            own.start,
                            own.end,
                            Math.round(Math.max(0, Math.min(1, ratio)) * 100) /
                                100,
                            false,
                        );
                    } else {
                        const [s, e] = shifted(
                            mode,
                            own.start,
                            own.end,
                            p.time - from.time,
                        );
                        show(
                            taskId,
                            mode,
                            s,
                            task?.type === "milestone" ? s : e,
                            0,
                            false,
                        );
                    }
                },
                end(p) {
                    this.move(p);
                    drop();
                },
                cancel,
            };
        },
        guardKeydown(event) {
            if (!preview?.grabbed) return false;
            const { key, shiftKey, altKey } = event;
            if (key === "Enter") drop();
            else if (key === "Escape") cancel();
            else if (key === "ArrowLeft" || key === "ArrowRight") {
                const { snap: s, firstDayOfWeek } = settings();
                const forward = (key === "ArrowRight") !== kit.rtl();
                const mode: Mode = shiftKey
                    ? altKey
                        ? "start"
                        : "end"
                    : "move";
                const at = mode === "end" ? preview.bar.end : preview.bar.start;
                const next = forward
                    ? nextOf(
                          startOf(at, s.unit, s.step, firstDayOfWeek),
                          s.unit,
                          s.step,
                      )
                    : startOf(at - 1, s.unit, s.step, firstDayOfWeek);
                const delta = next - at;
                const [a, b] = shifted(
                    mode,
                    preview.bar.start,
                    preview.bar.end,
                    delta,
                );
                show(
                    preview.taskId,
                    mode,
                    a,
                    m.get("task-by", { id: preview.taskId })?.type ===
                        "milestone"
                        ? a
                        : b,
                    0,
                    true,
                );
                kit.emit({
                    type: "announce",
                    kind: "move",
                    taskId: preview.taskId,
                    start: preview.start,
                    ...(preview.end ? { end: preview.end } : {}),
                });
            } else if (key !== "Tab") return true;
            else cancel();
            return true;
        },
        keydown(event) {
            const focus = kit.focus();
            if (event.key !== " " || !focus || focus.column !== kit.columns())
                return false;
            const own = m.get("task-span-by", { taskId: focus.taskId });
            if (
                !own ||
                !m.can("task.move", {
                    taskId: focus.taskId,
                    delta: { days: 0 },
                })
            )
                return false;
            show(focus.taskId, "move", own.start, own.end, 0, true);
            kit.emit({ type: "announce", kind: "grab", taskId: focus.taskId });
            return true;
        },
        attributes: {
            bar(into, taskId) {
                if (preview?.taskId !== taskId) return;
                into[preview.grabbed ? "data-grabbed" : "data-dragging"] = "";
                if (preview.refused) into["data-refused"] = "";
            },
        },
    };
}
