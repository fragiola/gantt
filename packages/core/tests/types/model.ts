// Type fixtures (compiled by `pnpm typecheck`, never run): the model's verbs are typed by their
// keys and by the installed features; `@ts-expect-error` marks what must not compile.
import type { GanttModel } from "../../src/index";
import { createGanttModel } from "../../src/model/gantt-model";

interface Types {
    readonly kinds: {
        readonly design: { readonly owner: string };
        readonly build: { readonly crew: number };
    };
}

const model = createGanttModel<Types>({
    version: 1,
    tasks: [
        {
            id: "a",
            type: "task",
            start: "2026-12-01",
            end: "2026-12-02",
            kind: "design",
            data: { owner: "ana" },
        },
    ],
});

export function payloads() {
    model.run("task.move", { taskId: "a", start: "2026-12-03" });
    model.run("task.move", { taskId: "a", delta: { days: 1 } });
    // @ts-expect-error: a missing field
    model.run("task.resize", { taskId: "a" });
    // @ts-expect-error: an id is a string
    model.run("task.remove", { taskId: 1 });
    // @ts-expect-error: an unknown command
    model.run("task.fly", {});
    // @ts-expect-error: a feature's command is not a core one without the feature
    model.run("selection.set", { taskIds: [] });
    model.can("link.add", {
        link: { fromTaskId: "a", toTaskId: "b", type: "finish-to-start" },
    });
    model.check("link.add", {
        // @ts-expect-error: a link type is one of four
        link: { fromTaskId: "a", toTaskId: "b", type: "fs" },
    });
}

export function reads() {
    const rows: readonly { taskId: string }[] = model.get("rows");
    const bar = model.get("bar-by", { taskId: "a" });
    const width: number | undefined = bar?.width;
    // @ts-expect-error: a -by key needs its payload
    model.get("bar-by");
    // @ts-expect-error: rows takes no payload
    model.get("rows", { taskId: "a" });
    model.get("children-by");
    const task = model.get("task-by", { id: "a" });
    if (task?.kind === "design") {
        const owner: string | undefined = task.data?.owner;
        void owner;
    }
    // @ts-expect-error: a kind's data is typed by the registry
    const crew: number | undefined =
        task?.kind === "design" ? task.data?.owner : undefined;
    model.is("task-expanded", { taskId: "a" });
    // @ts-expect-error: an unknown question
    model.is("task-flying", { taskId: "a" });
    return [rows, width, crew];
}

/** A model with features is assignable to the default model type. */
export const any: GanttModel<Types> = model;
