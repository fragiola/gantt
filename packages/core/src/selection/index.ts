// @fragiola/gantt/selection: `selection()` (D23). The selected tasks are model state: a list of
// ids kept to the tasks that exist (a removed task leaves it), set by `selection.set`, read by
// `selected-task-ids` and `task-selected`, controlled by the `selected` root prop. Its engine part
// selects on click (Ctrl/Cmd toggles, Shift extends) and by keyboard (Space, Shift+Up/Down).
import { defineCommand, fail, ok } from "../commands/define";
import { defineFeature, type GanttFeature } from "../features/define-feature";
import { IDS, obj } from "../schema/fragments";
import { freeze, type GanttState } from "../state/state";
import { selectionEngine } from "./selection-engine";

/** Options of {@link selection}. */
export interface SelectionOptions {
    /** one task at a time, or many (default) */
    readonly mode?: "single" | "multiple";
}

const sets = new WeakMap<readonly string[], Set<string>>();

/** Whether `taskId` is in the selection of `state` (a set per selection list: O(1)). */
export function isSelected(state: GanttState, taskId: string): boolean {
    const list = state.selection as readonly string[];
    let set = sets.get(list);
    if (!set) {
        set = new Set(list);
        sets.set(list, set);
    }
    return set.has(taskId);
}

const RESULT = obj({ taskIds: IDS }, ["taskIds"]);

/** The selection feature. */
export function selection(
    options: SelectionOptions = {},
): GanttFeature<"selection"> {
    const multiple = options.mode !== "single";
    const mark = (
        into: Record<string, string>,
        taskId: string,
        state: GanttState,
    ) => {
        if (isSelected(state, taskId)) into["data-selected"] = "";
    };
    return defineFeature({
        name: "selection",
        init: () => freeze([]),
        commands: [
            defineCommand({
                name: "selection.set",
                description:
                    "Sets the selected tasks (an empty list clears the selection).",
                payloadSchema: RESULT,
                resultSchema: RESULT,
                reduce(
                    { taskIds }: { readonly taskIds: readonly string[] },
                    { d },
                ) {
                    const ids = [...new Set(taskIds)];
                    const missing = ids.findIndex((id) => !d.task(id));
                    if (missing >= 0) {
                        return fail(
                            "not_found",
                            `no task "${ids[missing]}"`,
                            `/taskIds/${missing}`,
                        );
                    }
                    if (!multiple && ids.length > 1) {
                        return fail(
                            "invalid_payload",
                            "selects one task at most",
                            "/taskIds",
                        );
                    }
                    const now = d.slice<readonly string[]>("selection");
                    // the selection it already has (a click on the selected row) is kept: nothing commits
                    if (
                        ids.length !== now.length ||
                        ids.some((id, i) => id !== now[i])
                    )
                        d.slices.selection = freeze(ids);
                    return ok({ taskIds: ids });
                },
            }),
        ],
        get: { "selected-task-ids": (state) => state.selection },
        is: {
            "task-selected": (state, { taskId }: { readonly taskId: string }) =>
                isSelected(state, taskId),
        },
        rule(d) {
            const list = d.slice<readonly string[]>("selection");
            if (d.structural && list.some((id) => !d.task(id))) {
                d.slices.selection = freeze(list.filter((id) => d.task(id)));
            }
            return undefined;
        },
        attributes: {
            row(into, taskId, state) {
                mark(into, taskId, state);
                into["aria-selected"] = String(isSelected(state, taskId));
            },
            bar: mark,
            root(into) {
                if (multiple) into["aria-multiselectable"] = "true";
            },
        },
        rootProps: {
            selected: {
                get: "selected-task-ids",
                command: "selection.set",
                field: "taskIds",
            },
        },
        engine: (kit) => selectionEngine(kit, multiple),
    });
}
