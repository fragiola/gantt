import { describe, expect, it } from "vitest";
import { link, milestone, modelOf, project, summary, task } from "../fixture";

const refused = (reason: string) => ({
    ok: false,
    error: expect.objectContaining({ code: "refused", reason }),
});
const invalidAt = (path: string) => ({
    ok: false,
    error: expect.objectContaining({ code: "invalid_payload", path }),
});

describe("task.add", () => {
    it("adds under a summary at an exact index, or last, or at the root (E40)", () => {
        const model = project();
        expect(
            model.run("task.add", {
                task: { type: "task", start: "2026-12-02", end: "2026-12-04" },
                to: { parentId: "p", index: 1 },
            }),
        ).toEqual({ ok: true, value: { id: "task-1" } });
        expect(model.get("children-by", { taskId: "p" })).toEqual([
            "a",
            "task-1",
            "b",
        ]);
        model.run("task.add", {
            task: {
                id: "z",
                type: "milestone",
                start: "2026-12-04",
                parentId: "p",
            },
        });
        expect(model.get("children-by", { taskId: "p" })).toEqual([
            "a",
            "task-1",
            "b",
            "z",
        ]);
        model.run("task.add", {
            task: { id: "r", type: "summary" },
            to: { index: 0 },
        });
        expect(model.get("children-by")).toEqual(["r", "p", "m"]);
        model.run("task.add", {
            task: { id: "r1", type: "milestone", start: "2026-12-04" },
            to: { parentId: "r" },
        });
        expect(model.get("children-by", { taskId: "r" })).toEqual(["r1"]);
    });

    it("updates the ancestors' roll-up of a new child, leaving a collapsed summary collapsed (E14, E16)", () => {
        const model = modelOf([
            summary("p", { expanded: false }),
            task("a", "2026-12-01", "2026-12-02", { parentId: "p" }),
        ]);
        model.run("task.add", {
            task: { type: "task", start: "2026-12-05", end: "2026-12-09" },
            to: { parentId: "p" },
        });
        expect(model.get("task-span-by", { taskId: "p" })).toEqual({
            start: Date.UTC(2026, 11, 1),
            end: Date.UTC(2026, 11, 9),
        });
        expect(model.is("task-expanded", { taskId: "p" })).toBe(false);
    });

    it("refuses a parent that is not a summary, a missing one, a duplicate id and bad dates", () => {
        const model = project();
        const t = {
            type: "task",
            start: "2026-12-01",
            end: "2026-12-02",
        } as const;
        expect(
            model.run("task.add", { task: t, to: { parentId: "a" } }),
        ).toEqual(refused("not-summary"));
        expect(
            model.run("task.add", { task: t, to: { parentId: "nope" } }),
        ).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/to/parentId" },
        });
        expect(model.run("task.add", { task: { ...t, id: "a" } })).toEqual(
            invalidAt("/task/id"),
        );
        expect(
            model.run("task.add", { task: { ...t, end: "2026-12-01" } }),
        ).toEqual(invalidAt("/task/end"));
        expect(
            model.run("task.add", {
                task: {
                    ...t,
                    baseline: { start: "2026-12-01", end: "2026-12-02" },
                },
            }),
        ).toMatchObject({
            ok: false,
            error: {
                code: "invalid_payload",
                path: "/task/baseline",
                message: "requires baselines()",
            },
        });
    });
});

describe("task.update", () => {
    it("merges, keeping every other field; null removes one (E3, E4)", () => {
        const model = modelOf([
            task("a", "2026-12-01", "2026-12-03", {
                progress: 0.2,
                kind: "x",
                data: { owner: "ana" },
            }),
        ]);
        model.run("task.update", { taskId: "a", fields: { progress: 0.5 } });
        expect(model.get("task-by", { id: "a" })).toEqual(
            task("a", "2026-12-01", "2026-12-03", {
                progress: 0.5,
                kind: "x",
                data: { owner: "ana" },
            }),
        );
        model.run("batch", {
            commands: [
                {
                    command: "task.update",
                    payload: { taskId: "a", fields: { kind: null } },
                },
                {
                    command: "task.update",
                    payload: { taskId: "a", fields: { end: "2026-12-04" } },
                },
            ],
        });
        expect(model.get("task-by", { id: "a" })).toEqual(
            task("a", "2026-12-01", "2026-12-04", {
                progress: 0.5,
                data: { owner: "ana" },
            }),
        );
        model.run("task.update", {
            taskId: "a",
            fields: { end: "2026-12-03" },
        });
        model.run("task.update", { taskId: "a", fields: { kind: "x" } });
        expect(model.get("task-by", { id: "a" })).toMatchObject({
            kind: "x",
            end: "2026-12-03",
        });
    });

    it("refuses a type that its children or links forbid, and dates its type forbids", () => {
        const model = project();
        expect(
            model.run("task.update", { taskId: "p", fields: { type: "task" } }),
        ).toEqual(refused("has-children"));
        expect(
            model.run("task.update", {
                taskId: "a",
                fields: { type: "summary" },
            }),
        ).toEqual(refused("linked"));
        expect(
            model.run("task.update", {
                taskId: "m",
                fields: { end: "2026-12-11" },
            }),
        ).toEqual(invalidAt("/fields/end"));
        expect(
            model.run("task.update", {
                taskId: "m",
                fields: { type: "task", end: "2026-12-11" },
            }).ok,
        ).toBe(true);
        expect(
            model.run("task.update", {
                taskId: "a",
                fields: { nope: 1 } as never,
            }),
        ).toEqual(invalidAt("/fields/nope"));
    });
});

describe("task.move", () => {
    it("moves to a start keeping the duration, or by a delta", () => {
        const model = project();
        model.run("task.move", { taskId: "a", start: "2026-12-07" });
        expect(model.get("task-by", { id: "a" })).toMatchObject({
            start: "2026-12-07",
            end: "2026-12-09",
        });
        model.run("task.move", { taskId: "a", delta: { days: -2 } });
        expect(model.get("task-by", { id: "a" })).toMatchObject({
            start: "2026-12-05",
            end: "2026-12-07",
        });
        model.run("task.move", { taskId: "m", delta: { days: 1 } });
        expect(model.get("task-by", { id: "m" })).toEqual(
            milestone("m", "2026-12-11"),
        );
        // a delta of minutes turns a day-precision value timed
        model.run("task.move", { taskId: "a", delta: { minutes: 90 } });
        expect(model.get("task-by", { id: "a" })).toMatchObject({
            start: "2026-12-05T01:30:00Z",
            end: "2026-12-07T01:30:00Z",
        });
    });

    it("moves a summary's whole subtree by the same delta, in one step (E13)", () => {
        const model = project();
        const events: string[] = [];
        model.subscribe((event) => events.push(event.command));
        expect(
            model.run("task.move", { taskId: "p", start: "2026-12-11" }),
        ).toEqual({
            ok: true,
            value: { taskIds: ["a", "b"] },
        });
        expect(model.get("task-by", { id: "a" })).toMatchObject({
            start: "2026-12-11",
            end: "2026-12-13",
        });
        expect(model.get("task-by", { id: "b" })).toMatchObject({
            start: "2026-12-13",
            end: "2026-12-15",
        });
        expect(events).toEqual(["task.move"]);
        const empty = modelOf([summary("s")]);
        expect(
            empty.run("task.move", { taskId: "s", delta: { days: 1 } }),
        ).toEqual(refused("no-dates"));
    });

    it("keeps the wall clock on a day move across DST, in the display zone", () => {
        const model = modelOf(
            [
                task(
                    "a",
                    "2026-03-07T09:00:00-05:00",
                    "2026-03-07T17:00:00-05:00",
                ),
            ],
            [],
            {
                timeZone: "America/New_York",
            },
        );
        model.run("task.move", { taskId: "a", delta: { days: 1 } });
        expect(model.get("task-by", { id: "a" })).toMatchObject({
            start: "2026-03-08T09:00:00-04:00",
            end: "2026-03-08T17:00:00-04:00",
        });
    });
});

describe("task.resize and task.set-progress", () => {
    it("resizes either edge over many cells (E27), refusing a summary, a milestone and nonsense", () => {
        const model = project();
        expect(
            model.run("task.resize", {
                taskId: "a",
                edge: "start",
                to: "2026-11-20",
            }).ok,
        ).toBe(true);
        expect(model.get("task-by", { id: "a" })).toMatchObject({
            start: "2026-11-20",
            end: "2026-12-03",
        });
        model.run("task.resize", {
            taskId: "a",
            edge: "end",
            to: "2026-12-30",
        });
        expect(model.get("task-by", { id: "a" })).toMatchObject({
            end: "2026-12-30",
        });
        expect(
            model.run("task.resize", {
                taskId: "p",
                edge: "end",
                to: "2026-12-30",
            }),
        ).toEqual(refused("summary"));
        expect(
            model.run("task.resize", {
                taskId: "m",
                edge: "end",
                to: "2026-12-30",
            }),
        ).toEqual(refused("milestone"));
        expect(
            model.run("task.resize", {
                taskId: "a",
                edge: "end",
                to: "2026-11-20",
            }),
        ).toEqual(invalidAt("/to"));
        expect(
            model.run("task.resize", { taskId: "a", edge: "end", to: "soon" }),
        ).toEqual(invalidAt("/to"));
    });

    it("sets progress 0–1 on a task only", () => {
        const model = project();
        expect(
            model.run("task.set-progress", { taskId: "a", progress: 0.4 }).ok,
        ).toBe(true);
        expect(model.get("task-by", { id: "a" })?.progress).toBe(0.4);
        expect(
            model.run("task.set-progress", { taskId: "a", progress: 1.5 }),
        ).toEqual(invalidAt("/progress"));
        expect(
            model.run("task.set-progress", { taskId: "m", progress: 1 }),
        ).toEqual(refused("milestone"));
    });
});

describe("task.remove", () => {
    it("removes the branch and every link touching it (E5, E6)", () => {
        const model = modelOf(
            [
                summary("p"),
                summary("q", { parentId: "p" }),
                task("a", "2026-12-01", "2026-12-02", { parentId: "q" }),
                task("b", "2026-12-02", "2026-12-03", { parentId: "p" }),
                task("c", "2026-12-03", "2026-12-04"),
            ],
            [
                link("l1", "a", "c"),
                link("l2", "c", "b", "start-to-start"),
                link("l3", "a", "b"),
            ],
        );
        expect(model.run("task.remove", { taskId: "p" })).toEqual({
            ok: true,
            value: {
                taskIds: ["p", "q", "a", "b"],
                linkIds: ["l1", "l2", "l3"],
            },
        });
        expect(model.get("rows").map((row) => row.taskId)).toEqual(["c"]);
        expect(model.state.links).toEqual([]);
    });
});

describe("expand, data and flags", () => {
    it("expands and collapses a summary only, also when readonly (E17)", () => {
        const model = project({ readonly: true });
        expect(
            model.run("task.set-expanded", { taskId: "p", expanded: false }).ok,
        ).toBe(true);
        expect(model.get("rows").map((row) => row.taskId)).toEqual(["p", "m"]);
        expect(
            model.run("task.set-expanded", { taskId: "a", expanded: false }),
        ).toEqual(refused("not-summary"));
    });

    it("replaces data and sets flags; null removes a flag", () => {
        const model = project();
        model.run("task.set-data", { taskId: "a", data: { n: 1 } });
        model.run("task.set-flags", {
            taskId: "a",
            flags: { movable: false, deletable: true },
        });
        expect(model.get("task-by", { id: "a" })).toMatchObject({
            data: { n: 1 },
            movable: false,
            deletable: true,
        });
        model.run("task.set-flags", { taskId: "a", flags: { movable: null } });
        expect(model.get("task-by", { id: "a" })).not.toHaveProperty("movable");
    });
});

describe("the edit rules (D8): through run, can and check", () => {
    it("refuses every editing command when readonly, with the reason; can and check agree (E33)", () => {
        const model = project({ readonly: true });
        const edits = [
            ["task.move", { taskId: "a", delta: { days: 1 } }],
            ["task.resize", { taskId: "a", edge: "end", to: "2026-12-09" }],
            ["task.set-progress", { taskId: "a", progress: 1 }],
            ["task.update", { taskId: "a", fields: { progress: 1 } }],
            ["task.remove", { taskId: "a" }],
            ["task.set-data", { taskId: "a", data: 1 }],
            ["task.set-flags", { taskId: "a", flags: { editable: true } }],
            ["task.add", { task: { type: "milestone", start: "2026-12-01" } }],
            [
                "link.add",
                {
                    link: {
                        fromTaskId: "a",
                        toTaskId: "m",
                        type: "finish-to-start",
                    },
                },
            ],
            ["link.remove", { linkId: "l1" }],
        ] as const;
        for (const [command, payload] of edits) {
            expect(model.run(command, payload as never), command).toEqual(
                refused("readonly"),
            );
            expect(model.can(command, payload as never), command).toBe(false);
            expect(model.check(command, payload as never), command).toEqual(
                refused("readonly"),
            );
        }
        // settings.set is not an edit: it turns readonly off
        expect(
            model.run("settings.set", { settings: { readonly: false } }).ok,
        ).toBe(true);
        expect(
            model.can("task.move", { taskId: "a", delta: { days: 1 } }),
        ).toBe(true);
    });

    it("lets the most specific flag win: the task's flag, then editable, then readonly", () => {
        const model = modelOf(
            [
                task("a", "2026-12-01", "2026-12-02", { movable: false }),
                task("b", "2026-12-01", "2026-12-02", {
                    editable: false,
                    movable: true,
                }),
                task("c", "2026-12-01", "2026-12-02", { editable: true }),
                task("d", "2026-12-01", "2026-12-02", { editable: false }),
            ],
            [],
            { readonly: true },
        );
        const move = (taskId: string) =>
            model.check("task.move", { taskId, delta: { days: 1 } });
        expect(move("a")).toEqual(refused("movable"));
        expect(move("b").ok).toBe(true);
        expect(move("c").ok).toBe(true);
        expect(move("d")).toEqual(refused("editable"));
        expect(model.check("task.remove", { taskId: "c" }).ok).toBe(true);
        expect(
            model.check("task.resize", {
                taskId: "a",
                edge: "end",
                to: "2026-12-05",
            }),
        ).toEqual(refused("readonly"));
    });

    it("answers not_found for a missing task, with its path", () => {
        const model = project();
        expect(
            model.run("task.move", { taskId: "nope", delta: { days: 1 } }),
        ).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/taskId" },
        });
    });
});
