import { describe, expect, it } from "vitest";
import type { CommandEvent } from "../../src/index";
import { project } from "../fixture";

describe("the command bus", () => {
    it("runs a batch as one atomic step with one event", () => {
        const model = project();
        const events: CommandEvent[] = [];
        model.subscribe((event) => events.push(event));
        const result = model.run("batch", {
            commands: [
                {
                    command: "task.move",
                    payload: { taskId: "a", delta: { days: 1 } },
                },
                {
                    command: "task.set-progress",
                    payload: { taskId: "b", progress: 0.5 },
                },
            ],
        });
        expect(result.ok).toBe(true);
        expect(events).toHaveLength(1);
        expect(events[0]?.commands?.map((step) => step.command)).toEqual([
            "task.move",
            "task.set-progress",
        ]);
        const before = model.state;
        const failed = model.run("batch", {
            commands: [
                {
                    command: "task.move",
                    payload: { taskId: "a", delta: { days: 1 } },
                },
                {
                    command: "task.move",
                    payload: { taskId: "nope", delta: { days: 1 } },
                },
            ],
        });
        expect(failed).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/commands/1/payload/taskId" },
        });
        expect(model.state).toBe(before);
        expect(events).toHaveLength(1);
        expect(
            model.run("batch", {
                commands: [{ command: "task.fly", payload: {} }],
            }),
        ).toMatchObject({
            ok: false,
            error: { code: "unknown_command", path: "/commands/0/command" },
        });
    });

    it("dispatches untrusted JSON: envelope and payload validated first", () => {
        const model = project();
        expect(model.dispatch(null)).toMatchObject({
            ok: false,
            error: { code: "invalid_payload", path: "" },
        });
        expect(model.dispatch({ command: 1 })).toMatchObject({
            error: { path: "/command" },
        });
        expect(
            model.dispatch({ command: "task.fly", payload: {} }),
        ).toMatchObject({
            error: { code: "unknown_command", path: "/command" },
        });
        expect(
            model.dispatch({
                command: "selection.set",
                payload: { taskIds: [] },
            }),
        ).toMatchObject({
            error: {
                code: "not_found",
                message: '"selection.set" requires selection()',
            },
        });
        expect(
            model.dispatch({ command: "task.move", payload: { taskId: 3 } }),
        ).toMatchObject({
            error: { code: "invalid_payload", path: "/payload/taskId" },
        });
        expect(
            model.dispatch({ command: "task.move", payload: {}, extra: 1 }),
        ).toMatchObject({
            error: { path: "/extra" },
        });
        expect(
            model.dispatch({
                command: "task.move",
                payload: {},
                transient: "yes",
            }),
        ).toMatchObject({
            error: { path: "/transient" },
        });
        const meta: unknown[] = [];
        model.subscribe((event) => meta.push(event.meta));
        expect(
            model.dispatch(
                {
                    command: "task.move",
                    payload: { taskId: "a", delta: { days: 1 } },
                    meta: { a: 1 },
                }.meta
                    ? {
                          command: "task.move",
                          payload: { taskId: "a", delta: { days: 1 } },
                      }
                    : {},
                { meta: { source: "assistant" } },
            ).ok,
        ).toBe(true);
        expect(meta).toEqual([{ source: "assistant" }]);
    });

    it("runs middleware outermost first, with dryRun on can and check; a veto stops a command", () => {
        const model = project();
        const seen: string[] = [];
        model.use((ctx, next) => {
            seen.push(`${ctx.command}:${ctx.dryRun}`);
            if (ctx.command === "task.remove")
                return {
                    ok: false,
                    error: { code: "vetoed", message: "kept" },
                };
            return next();
        });
        model.use((ctx, next) => {
            if (ctx.command === "task.set-progress") {
                ctx.payload = { ...(ctx.payload as object), progress: 0.25 };
            }
            return next();
        });
        expect(model.can("task.remove", { taskId: "a" })).toBe(false);
        expect(
            model.run("task.set-progress", { taskId: "a", progress: 1 }).ok,
        ).toBe(true);
        expect(model.get("task-by", { id: "a" })?.progress).toBe(0.25);
        expect(seen).toEqual(["task.remove:true", "task.set-progress:false"]);
    });

    it("re-validates a payload a middleware rewrote, and reports a throwing middleware", () => {
        const model = project();
        const remove = model.use((ctx, next) => {
            ctx.payload = { taskId: 5 };
            return next();
        });
        expect(
            model.run("task.set-progress", { taskId: "a", progress: 1 }),
        ).toMatchObject({
            ok: false,
            error: { code: "invalid_payload", path: "/taskId" },
        });
        remove();
        model.use(() => {
            throw new Error("boom");
        });
        expect(
            model.run("task.set-progress", { taskId: "a", progress: 1 }),
        ).toEqual({
            ok: false,
            error: { code: "middleware_error", message: "boom" },
        });
    });

    it("queues a command a middleware or a listener issues, after the current one", () => {
        const model = project();
        const order: string[] = [];
        model.subscribe((event) => {
            order.push(event.command);
            if (event.command === "task.set-progress") {
                model.run("task.set-data", { taskId: "a", data: "later" });
            }
        });
        model.use((ctx, next) => {
            if (ctx.command === "task.set-progress" && !ctx.dryRun) {
                expect(
                    model.run("task.set-data", { taskId: "b", data: 1 }),
                ).toMatchObject({
                    ok: false,
                    error: { code: "queued" },
                });
            }
            return next();
        });
        model.run("task.set-progress", { taskId: "a", progress: 1 });
        expect(order).toEqual([
            "task.set-progress",
            "task.set-data",
            "task.set-data",
        ]);
        expect(model.get("task-by", { id: "a" })?.data).toBe("later");
    });

    it("emits before and after, sharing every untouched object", () => {
        const model = project();
        let event: CommandEvent | undefined;
        model.subscribe((e) => {
            event = e;
        });
        model.run("task.set-progress", { taskId: "a", progress: 0.5 });
        expect(event?.before.tasks[2]).toBe(event?.after.tasks[2]);
        expect(event?.before.tasks[1]).not.toBe(event?.after.tasks[1]);
        expect(event?.before.links).toBe(event?.after.links);
        expect(Object.isFrozen(event?.after)).toBe(true);
        expect(Object.isFrozen(event?.after.tasks)).toBe(true);
    });

    it("lists every command with its description and JSON Schemas", () => {
        const model = project();
        const commands = model.get("commands");
        expect(commands.map((c) => c.name)).toEqual([
            "task.add",
            "task.update",
            "task.move",
            "task.resize",
            "task.set-progress",
            "task.remove",
            "task.set-expanded",
            "task.set-data",
            "task.set-flags",
            "link.add",
            "link.update",
            "link.remove",
            "settings.set",
            "view.set-range",
            "batch",
        ]);
        for (const c of commands) {
            expect(c.description.length, c.name).toBeGreaterThan(20);
            expect(c.payloadSchema, c.name).toBeTypeOf("object");
            expect(c.resultSchema, c.name).toMatchObject({ type: "object" });
        }
    });
});

describe("settings.set and view.set-range", () => {
    it("merges settings, null restoring a default, and validates them", () => {
        const model = project({ cellWidth: 30 });
        expect(
            model.run("settings.set", {
                settings: { rowHeight: 40, cellWidth: null },
            }).ok,
        ).toBe(true);
        expect(model.state.settings).toEqual({ rowHeight: 40 });
        expect(model.get("cell-width")).toBe(40);
        expect(
            model.run("settings.set", {
                settings: { timeZone: "Nowhere/Land" },
            }),
        ).toMatchObject({
            ok: false,
            error: { code: "invalid_payload", path: "/settings/timeZone" },
        });
        expect(
            model.run("settings.set", {
                settings: { workingTime: { weekdays: [1] } },
            }),
        ).toMatchObject({
            ok: false,
            error: { message: "requires workingTime()" },
        });
    });

    it("sets the range shown over the derived one, null going back", () => {
        const model = project();
        const derived = model.get("range");
        model.run("view.set-range", {
            range: { start: "2026-12-01", end: "2026-12-15" },
        });
        expect(model.get("range")).toEqual({
            start: "2026-12-01",
            end: "2026-12-15",
        });
        expect(
            model.run("view.set-range", {
                range: { start: "2026-12-15", end: "2026-12-01" },
            }),
        ).toMatchObject({
            ok: false,
            error: { path: "/range" },
        });
        model.run("view.set-range", { range: null });
        expect(model.get("range")).toEqual(derived);
    });
});
