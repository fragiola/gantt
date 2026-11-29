// Type fixtures (compiled by `pnpm typecheck`, never run): the registry narrows a task's `data` in
// the parts' states and the children functions, and a feature's root prop and engine keys compile
// only when it is installed. `@ts-expect-error` marks what must not compile.
import {
    createGanttModel,
    Gantt,
    type GanttTypes,
    useGantt,
    useGanttRef,
} from "../../src";
import { drag } from "../../src/drag";
import { selection } from "../../src/selection";

interface Types extends GanttTypes {
    readonly kinds: { design: { owner: string }; build: { team: number } };
}

const features = [selection(), drag()] as const;
const model = createGanttModel<Types, typeof features>(
    { version: 1, tasks: [] },
    { features },
);
const bare = createGanttModel<Types>({ version: 1, tasks: [] });

export function WithFeatures() {
    const gantt = useGanttRef<Types, typeof features>();
    void gantt.current?.engine.get("drag-preview");
    void gantt.current?.model.get("selected-task-ids");
    return (
        <Gantt.Root
            model={model}
            ganttRef={gantt}
            selected={["a"]}
            onSelectedChange={(ids) => void ids.length}
        >
            <Gantt.Rows<Types>>
                {(task) => {
                    if (task.kind === "design")
                        void task.data?.owner.toUpperCase();
                    if (task.kind === "build") void task.data?.team.toFixed();
                    // @ts-expect-error a design task's data has no team
                    if (task.kind === "design") void task.data?.team;
                    return (
                        <Gantt.Row<Types>
                            className={(state) =>
                                state.task.kind === "build"
                                    ? "build"
                                    : undefined
                            }
                        />
                    );
                }}
            </Gantt.Rows>
        </Gantt.Root>
    );
}

export function WithoutFeatures() {
    const gantt = useGanttRef<Types>();
    // @ts-expect-error the drag feature is not installed
    void gantt.current?.engine.get("drag-preview");
    const { model: m } = useGantt<Types>();
    // @ts-expect-error the selection feature is not installed
    void m.get("selected-task-ids");
    return (
        <>
            {/* @ts-expect-error `selected` needs selection() */}
            <Gantt.Root model={bare} selected={["a"]} />
            {/* @ts-expect-error `onSelectedChange` needs selection() */}
            <Gantt.Root model={bare} onSelectedChange={() => {}} />
            <Gantt.Root features={[selection()]} selected={[]} />
            <Gantt.Root
                model={bare}
                onTaskClick={(event) => void event.taskId}
            />
        </>
    );
}
