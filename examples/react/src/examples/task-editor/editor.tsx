import type { GanttModel, GanttTask } from "@fragiola/gantt-react";
import { type FormEvent, useState } from "react";
import { Clickable } from "#/components/atoms/clickable";
import { Input } from "#/components/atoms/fields";
import { Dialog } from "#/components/ui/dialog";
import { Field } from "#/components/ui/field";
import type { Types } from "../_kit/data";
import { dayAfter, dayBefore, nameOf } from "../_kit/format";
import * as styles from "./styles";

// The task editor: a dialog of the app's (the package ships none), opened by a click on a task.
// Saving runs one `batch` (its name with `task.set-data`, its dates and progress with
// `task.update`): one step, refused as a whole when a date is wrong (the end before the start).
// The finish is shown inclusive (the task's last day); the document's end is the day after.
export function TaskEditor(props: {
    model: GanttModel<Types>;
    task: GanttTask<Types> | undefined;
    onClose: () => void;
}) {
    const { model, task, onClose } = props;
    return (
        <Dialog.Root
            open={task !== undefined}
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <Dialog.Portal>
                <Dialog.Backdrop />
                <Dialog.Content>
                    {task ? (
                        <EditorForm
                            key={task.id}
                            model={model}
                            task={task}
                            onClose={onClose}
                        />
                    ) : null}
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

function EditorForm(props: {
    model: GanttModel<Types>;
    task: GanttTask<Types>;
    onClose: () => void;
}) {
    const { model, task, onClose } = props;
    const [name, setName] = useState(nameOf(task));
    const [start, setStart] = useState(task.start?.slice(0, 10) ?? "");
    const [finish, setFinish] = useState(task.end ? dayBefore(task.end) : "");
    const [progress, setProgress] = useState(
        String(Math.round((task.progress ?? 0) * 100)),
    );
    const [error, setError] = useState("");
    const dated = task.type !== "summary";
    const ranged = task.type === "task";
    const submit = (event: FormEvent) => {
        event.preventDefault();
        const fields = ranged
            ? {
                  start,
                  end: dayAfter(finish),
                  progress: Math.min(1, Math.max(0, Number(progress) / 100)),
              }
            : dated
              ? { start }
              : {};
        const result = model.run("batch", {
            commands: [
                {
                    command: "task.set-data",
                    payload: {
                        taskId: task.id,
                        data: {
                            ...task.data,
                            name: name.trim() || nameOf(task),
                        },
                    },
                },
                ...(dated
                    ? [
                          {
                              command: "task.update",
                              payload: { taskId: task.id, fields },
                          },
                      ]
                    : []),
            ],
        });
        if (result.ok) onClose();
        else setError("The finish must be on or after the start.");
    };
    return (
        <form onSubmit={submit} className={styles.form}>
            <Dialog.Header>
                <Dialog.Title>Edit task</Dialog.Title>
                <Dialog.Description>{nameOf(task)}</Dialog.Description>
            </Dialog.Header>
            <Dialog.Body>
                <Field.Root>
                    <Field.Label>Name</Field.Label>
                    <Field.Row>
                        <Field.Body>
                            <Input
                                autoFocus
                                value={name}
                                onChange={(event) =>
                                    setName(event.target.value)
                                }
                            />
                        </Field.Body>
                    </Field.Row>
                </Field.Root>
                {dated ? (
                    <Field.Root>
                        <Field.Label>{ranged ? "Start" : "Date"}</Field.Label>
                        <Field.Row>
                            <Field.Body>
                                <Input
                                    type="date"
                                    required
                                    value={start}
                                    onChange={(event) =>
                                        setStart(event.target.value)
                                    }
                                />
                            </Field.Body>
                        </Field.Row>
                    </Field.Root>
                ) : null}
                {ranged ? (
                    <>
                        <Field.Root>
                            <Field.Label>Finish</Field.Label>
                            <Field.Row>
                                <Field.Body>
                                    <Input
                                        type="date"
                                        required
                                        value={finish}
                                        onChange={(event) =>
                                            setFinish(event.target.value)
                                        }
                                    />
                                </Field.Body>
                            </Field.Row>
                        </Field.Root>
                        <Field.Root>
                            <Field.Label>Progress (%)</Field.Label>
                            <Field.Row>
                                <Field.Body>
                                    <Input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={progress}
                                        onChange={(event) =>
                                            setProgress(event.target.value)
                                        }
                                    />
                                </Field.Body>
                            </Field.Row>
                        </Field.Root>
                    </>
                ) : null}
                {error ? (
                    <p role="alert" className={styles.error}>
                        {error}
                    </p>
                ) : null}
            </Dialog.Body>
            <Dialog.Footer>
                <Dialog.Close render={<Clickable.Button variant="outline" />}>
                    Cancel
                </Dialog.Close>
                <Clickable.Button type="submit" className={styles.primary}>
                    Save
                </Clickable.Button>
            </Dialog.Footer>
        </form>
    );
}
