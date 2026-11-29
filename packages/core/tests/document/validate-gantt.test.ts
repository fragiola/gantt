import { describe, expect, it } from "vitest";
import { GanttValidationError, validateGantt } from "../../src/index";
import { createGanttModel } from "../../src/model/gantt-model";
import { doc, link, milestone, project, summary, task } from "../fixture";

/** The issues of a document, as `path message` lines. */
const issuesOf = (json: unknown) =>
    validateGantt(json).map((issue) => `${issue.path} ${issue.message}`);

describe("the v1 document", () => {
    it("round-trips: gantt-json of a loaded document is the document", () => {
        const json = doc(
            [
                summary("p", { expanded: false, data: { owner: "ana" } }),
                task("a", "2026-12-01", "2026-12-03", {
                    parentId: "p",
                    progress: 0.5,
                    kind: "design",
                    movable: false,
                }),
                task("b", "2026-12-03T09:00:00-03:00", "2026-12-04T18:00:00Z", {
                    parentId: "p",
                }),
                milestone("m", "2026-12-10"),
            ],
            [link("l", "a", "b", "start-to-start")],
            {
                timeZone: "America/Sao_Paulo",
                scales: [{ unit: "week", step: 1 }],
            },
        );
        const model = createGanttModel(json);
        expect(model.get("gantt-json")).toEqual(json);
        expect(
            createGanttModel(model.get("gantt-json")).get("gantt-json"),
        ).toEqual(json);
        // a copy: the input is never kept nor frozen
        expect(Object.isFrozen(json.tasks[0])).toBe(false);
        expect(Object.isFrozen(model.state.tasks[0])).toBe(true);
    });

    it("generates missing ids with createId, never with crypto, skipping a taken one", () => {
        const model = createGanttModel(
            {
                version: 1,
                tasks: [
                    { type: "task", start: "2026-12-01", end: "2026-12-02" },
                    { id: "x", type: "milestone", start: "2026-12-02" },
                    { type: "milestone", start: "2026-12-03" },
                ],
            },
            { createId: () => "x" },
        );
        expect(model.state.tasks.map((one) => one.id)).toEqual([
            "x-1",
            "x",
            "x-2",
        ]);
        const counted = createGanttModel({
            version: 1,
            tasks: [
                { type: "task", start: "2026-12-01", end: "2026-12-02" },
                { id: "task-1", type: "milestone", start: "2026-12-02" },
            ],
        });
        expect(counted.state.tasks.map((one) => one.id)).toEqual([
            "task-2",
            "task-1",
        ]);
        const linked = createGanttModel({
            version: 1,
            tasks: [milestone("a", "2026-12-01"), milestone("b", "2026-12-02")],
            links: [
                { fromTaskId: "a", toTaskId: "b", type: "finish-to-start" },
            ],
        });
        expect(linked.state.links.map((one) => one.id)).toEqual(["link-1"]);
    });

    it("throws a GanttValidationError listing every issue with its JSON path", () => {
        try {
            createGanttModel({
                version: 1,
                tasks: [{ id: 7, type: "task" }],
            } as never);
            expect.unreachable();
        } catch (error) {
            expect(error).toBeInstanceOf(GanttValidationError);
            expect((error as GanttValidationError).issues).toEqual([
                { path: "/tasks/0/id", message: "must be a string" },
            ]);
        }
    });

    it("refuses a number as an id: the integer-string bug cannot happen (E1)", () => {
        expect(
            issuesOf({
                version: 1,
                tasks: [{ id: 1, type: "milestone", start: "2026-12-01" }],
            }),
        ).toEqual(["/tasks/0/id must be a string"]);
    });

    it("checks the shapes against the schema", () => {
        expect(issuesOf({ version: 2, tasks: [] })).toEqual([
            "/version must be 1",
        ]);
        expect(issuesOf({ version: 1 })).toEqual(["/tasks is required"]);
        expect(issuesOf({ version: 1, tasks: [], extra: 1 })).toEqual([
            "/extra is not allowed",
        ]);
        expect(
            issuesOf(
                doc([task("a", "2026-12-01", "2026-12-02", { progress: 2 })]),
            ),
        ).toEqual(["/tasks/0/progress must be at most 1"]);
        expect(
            issuesOf(
                doc([], [], { scales: [{ unit: "decade", step: 1 } as never] }),
            ),
        ).toEqual([
            '/settings/scales/0/unit must be one of "hour", "day", "week", "month", "quarter", "year"',
        ]);
        expect(issuesOf(null)).toEqual([" must be an object"]);
    });

    it("checks the dates by task type", () => {
        expect(
            issuesOf(
                doc([
                    summary("s", { start: "2026-12-01" }),
                    milestone("m", "2026-12-01", { end: "2026-12-02" }),
                    task("t", "2026-12-03", "2026-12-03"),
                    task("u", "2026-02-30", "2026-03-01"),
                    { id: "v", type: "task", start: "2026-12-01" } as never,
                    { id: "w", type: "milestone" } as never,
                ]),
            ),
        ).toEqual([
            "/tasks/0/start is derived on a summary",
            "/tasks/1/end is not allowed on a milestone",
            "/tasks/2/end must be after start",
            "/tasks/3/start must be a date YYYY-MM-DD or an RFC 3339 date-time",
            "/tasks/4/end is required",
            "/tasks/5/start is required",
        ]);
    });

    it("checks references, parents and their cycles", () => {
        expect(
            issuesOf(
                doc([
                    task("a", "2026-12-01", "2026-12-02"),
                    task("a", "2026-12-01", "2026-12-02"),
                    task("b", "2026-12-01", "2026-12-02", { parentId: "nope" }),
                    task("c", "2026-12-01", "2026-12-02", { parentId: "a" }),
                    summary("x", { parentId: "y" }),
                    summary("y", { parentId: "x" }),
                ]),
            ),
        ).toEqual([
            "/tasks/1/id is a duplicate id",
            "/tasks/2/parentId is not a task",
            "/tasks/3/parentId is not a summary",
            "/tasks/4/parentId makes a parent cycle",
            "/tasks/5/parentId makes a parent cycle",
        ]);
    });

    it("checks links: missing tasks, summaries, self-links, duplicates and cycles", () => {
        const tasks = [
            summary("s"),
            task("a", "2026-12-01", "2026-12-02", { parentId: "s" }),
            task("b", "2026-12-02", "2026-12-03"),
            task("c", "2026-12-03", "2026-12-04"),
        ];
        expect(
            issuesOf(
                doc(tasks, [
                    link("1", "a", "nope"),
                    link("2", "s", "b"),
                    link("3", "b", "b"),
                    link("4", "a", "b"),
                    link("5", "a", "b"),
                    link("4", "a", "b", "finish-to-finish"),
                ]),
            ),
        ).toEqual([
            "/links/0/toTaskId is not a task",
            "/links/1/fromTaskId is a summary (links join tasks and milestones)",
            "/links/2 links a task to itself",
            "/links/4 is a duplicate link",
            "/links/5/id is a duplicate id",
        ]);
        expect(
            issuesOf(
                doc(tasks, [
                    link("1", "a", "b"),
                    link("2", "b", "c"),
                    link("3", "c", "a"),
                ]),
            ),
        ).toEqual(["/links/1 makes a dependency cycle"]);
    });

    it("checks the settings: a zone, a locale and a range", () => {
        expect(
            issuesOf(
                doc([], [], {
                    timeZone: "Mars/Olympus",
                }),
            ),
        ).toEqual(["/settings/timeZone is not a known time zone"]);
        expect(
            issuesOf(
                doc([], [], {
                    locale: "not a locale!",
                    range: { start: "2026-12-05", end: "2026-12-01" },
                }),
            ),
        ).toEqual([
            "/settings/locale is not a BCP 47 locale",
            "/settings/range must be a valid range",
        ]);
        expect(issuesOf(doc([], [], { scales: [] }))).toEqual([
            "/settings/scales must not be empty",
        ]);
    });

    it("refuses a feature's field without its feature, naming it, never dropping it", () => {
        expect(
            issuesOf(
                doc(
                    [
                        task("a", "2026-12-01", "2026-12-02", {
                            baseline: {
                                start: "2026-12-01",
                                end: "2026-12-02",
                            },
                        }),
                        task("b", "2026-12-02", "2026-12-03"),
                    ],
                    [link("l", "a", "b", "finish-to-start", { lag: 60 })],
                    { workingTime: { weekdays: [1, 2, 3, 4, 5] } },
                ),
            ),
        ).toEqual([
            "/settings/workingTime requires workingTime()",
            "/tasks/0/baseline requires baselines()",
            "/links/0/lag requires scheduling()",
        ]);
    });

    it("leaves no stale state when a document is replaced: a new model, the same queries (E7, E8)", () => {
        const first = project();
        first.get("link-path-by", { linkId: "l1" });
        const second = createGanttModel(
            doc(
                [
                    task("a", "2027-01-04", "2027-01-06"),
                    task("b", "2027-01-06", "2027-01-08"),
                ],
                [link("l1", "a", "b")],
            ),
        );
        expect(second.get("rows").map((row) => row.taskId)).toEqual(["a", "b"]);
        expect(second.get("range")).toEqual({
            start: "2026-12-01",
            end: "2027-03-01",
        });
        expect(second.get("link-path-by", { linkId: "l1" })).not.toEqual(
            first.get("link-path-by", { linkId: "l1" }),
        );
    });
});
