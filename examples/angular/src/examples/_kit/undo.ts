// Undo/redo for a Gantt model, as app code: the package ships none, so what counts as a step is the
// app's (here: a change of the tasks or the links; not the selection, the zoom or the settings).
// Shaped like Calendar's (fragiola/calendar, examples/react/src/examples/_kit/undo.ts), same author
// and licence; it records the command bus's commits (`model.subscribe`: each one carries the state
// before it). Copy it and change it freely.
import type {
    AnyTypes,
    GanttFeatures,
    GanttLink,
    GanttModel,
    GanttState,
    GanttTask,
    GanttTypes,
} from "@fragiola/gantt-angular";

/** `meta` of the batch an undo or a redo runs, so the middleware does not record it as a step. */
const UNDO_META = { undo: true } as const;

/** A step of the history: the command that made it, for a label ("Undo task.move"). */
export interface UndoStep {
    readonly command: string;
}

/** The state of an {@link UndoManager}: the same object until something changes. */
export interface UndoSnapshot {
    readonly canUndo: boolean;
    readonly canRedo: boolean;
    readonly undoSteps: readonly UndoStep[];
    readonly redoSteps: readonly UndoStep[];
}

interface Entry {
    readonly step: UndoStep;
    readonly tasks: readonly GanttTask[];
    readonly links: readonly GanttLink[];
}

/** The dated fields a step may change on a task, put back by `task.update`. */
const FIELDS = ["start", "end", "progress", "manual", "data"] as const;

/**
 * The commands that take the model from `now` back to `then`: tasks and links removed since are
 * added back (in their order), the ones added since are removed, a changed task's fields are put
 * back. Run as one `batch`: one step, one commit.
 */
export function restoreCommands(
    now: Pick<GanttState, "tasks" | "links">,
    then: Pick<GanttState, "tasks" | "links">,
): { command: string; payload: unknown }[] {
    const commands: { command: string; payload: unknown }[] = [];
    const before = new Map(then.tasks.map((task) => [task.id, task]));
    const after = new Map(now.tasks.map((task) => [task.id, task]));
    const linksBefore = new Set(then.links.map((link) => link.id));
    const linksAfter = new Set(now.links.map((link) => link.id));
    for (const link of now.links) {
        if (!linksBefore.has(link.id))
            commands.push({
                command: "link.remove",
                payload: { linkId: link.id },
            });
    }
    for (const task of now.tasks) {
        // a new branch goes with its top: removing it removes its descendants
        if (
            !before.has(task.id) &&
            (task.parentId === undefined || before.has(task.parentId))
        )
            commands.push({
                command: "task.remove",
                payload: { taskId: task.id },
            });
    }
    then.tasks.forEach((task) => {
        const current = after.get(task.id);
        if (!current) {
            const siblings = then.tasks.filter(
                (other) => other.parentId === task.parentId,
            );
            const { id: _id, parentId, ...rest } = task;
            commands.push({
                command: "task.add",
                payload: {
                    task: { id: task.id, ...rest },
                    to: {
                        ...(parentId === undefined ? {} : { parentId }),
                        index: siblings.indexOf(task),
                    },
                },
            });
        } else if (current !== task && task.type !== "summary") {
            const fields: Record<string, unknown> = {};
            for (const field of FIELDS) {
                if (current[field] !== task[field])
                    fields[field] = task[field] ?? null;
            }
            if (Object.keys(fields).length > 0)
                commands.push({
                    command: "task.update",
                    payload: { taskId: task.id, fields },
                });
        }
    });
    for (const link of then.links) {
        if (!linksAfter.has(link.id))
            commands.push({ command: "link.add", payload: { link } });
    }
    return commands;
}

/**
 * Undo/redo over the command bus: every commit that changes the tasks or the links is a step, and
 * the state before it is kept. Undo and redo run one `batch` that puts it
 * back. A drag is one step: the engine runs one command on its drop.
 *
 * ```ts
 * const undo = new UndoManager(model);
 * model.run("task.remove", { taskId: "build" });
 * undo.undo();
 * ```
 */
export class UndoManager<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = GanttFeatures,
> {
    private readonly model: GanttModel;
    private undoBuffer: Entry[] = [];
    private redoBuffer: Entry[] = [];
    private readonly listeners = new Set<() => void>();
    private snapshot: UndoSnapshot;
    /** stops listening */
    readonly dispose: () => void;

    constructor(model: GanttModel<T, F>) {
        this.model = model as unknown as GanttModel;
        this.snapshot = this.createSnapshot();
        this.dispose = this.model.subscribe((event) => {
            if (event.transient || event.meta?.undo === true) return;
            const { before, after } = event;
            if (before.tasks === after.tasks && before.links === after.links)
                return;
            this.undoBuffer.push({
                step: { command: event.command },
                tasks: before.tasks,
                links: before.links,
            });
            this.redoBuffer = [];
            this.changed();
        });
    }

    undo() {
        this.swap(this.undoBuffer, this.redoBuffer);
    }

    redo() {
        this.swap(this.redoBuffer, this.undoBuffer);
    }

    /** The current state, the same object until it changes (bound, for `useSyncExternalStore`). */
    getSnapshot = (): UndoSnapshot => this.snapshot;

    /** Calls `listener` whenever the snapshot changes; returns its remover (bound). */
    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };

    private swap(from: Entry[], to: Entry[]) {
        const entry = from.pop();
        if (!entry) return;
        const { tasks, links } = this.model.state;
        to.push({ step: entry.step, tasks, links });
        this.model.run(
            "batch",
            { commands: restoreCommands({ tasks, links }, entry) },
            { meta: UNDO_META },
        );
        this.changed();
    }

    private changed() {
        this.snapshot = this.createSnapshot();
        for (const listener of [...this.listeners]) listener();
    }

    private createSnapshot(): UndoSnapshot {
        return {
            canUndo: this.undoBuffer.length > 0,
            canRedo: this.redoBuffer.length > 0,
            undoSteps: this.undoBuffer.map((entry) => entry.step),
            redoSteps: this.redoBuffer.map((entry) => entry.step),
        };
    }
}
