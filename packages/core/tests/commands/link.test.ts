import { describe, expect, it } from "vitest";
import { link, modelOf, project, summary, task } from "../fixture";

const refused = (reason: string) => ({
    ok: false,
    error: expect.objectContaining({ code: "refused", reason }),
});

describe("link commands", () => {
    it("adds a link of each type, with a generated id", () => {
        const model = project();
        for (const type of [
            "start-to-start",
            "finish-to-finish",
            "start-to-finish",
        ] as const) {
            expect(
                model.run("link.add", {
                    link: { fromTaskId: "a", toTaskId: "b", type },
                }).ok,
            ).toBe(true);
        }
        expect(model.state.links.map((one) => [one.id, one.type])).toEqual([
            ["l1", "finish-to-start"],
            ["l2", "finish-to-start"],
            ["link-1", "start-to-start"],
            ["link-2", "finish-to-finish"],
            ["link-3", "start-to-finish"],
        ]);
    });

    it("refuses a self-link, a duplicate, a cycle, a summary and a missing task, through run, can and check", () => {
        const model = project();
        const add = (fromTaskId: string, toTaskId: string) =>
            ({
                link: { fromTaskId, toTaskId, type: "finish-to-start" },
            }) as const;
        expect(model.run("link.add", add("a", "a"))).toEqual(refused("self"));
        expect(model.run("link.add", add("a", "b"))).toEqual(
            refused("duplicate"),
        );
        expect(model.run("link.add", add("m", "a"))).toEqual(refused("cycle"));
        expect(model.can("link.add", add("m", "a"))).toBe(false);
        expect(model.check("link.add", add("p", "m"))).toEqual(
            refused("summary"),
        );
        expect(model.check("link.add", add("a", "zz"))).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/link/toTaskId" },
        });
        expect(model.can("link.add", add("a", "m"))).toBe(true);
    });

    it("respects linkable on both ends", () => {
        const model = modelOf([
            task("a", "2026-12-01", "2026-12-02", { linkable: false }),
            task("b", "2026-12-02", "2026-12-03"),
        ]);
        expect(
            model.run("link.add", {
                link: {
                    fromTaskId: "b",
                    toTaskId: "a",
                    type: "finish-to-start",
                },
            }),
        ).toEqual(refused("linkable"));
    });

    it("refuses lag without scheduling(), naming it", () => {
        const model = project();
        expect(
            model.run("link.add", {
                link: {
                    fromTaskId: "a",
                    toTaskId: "m",
                    type: "finish-to-start",
                    lag: 60,
                },
            }),
        ).toMatchObject({
            ok: false,
            error: {
                code: "invalid_payload",
                path: "/link/lag",
                message: "requires scheduling()",
            },
        });
    });

    it("updates a type, refusing one that duplicates another link, and removes a link", () => {
        const model = modelOf(
            [
                task("a", "2026-12-01", "2026-12-02"),
                task("b", "2026-12-02", "2026-12-03"),
            ],
            [link("x", "a", "b"), link("y", "a", "b", "start-to-start")],
        );
        expect(
            model.run("link.update", {
                linkId: "y",
                fields: { type: "finish-to-start" },
            }),
        ).toEqual(refused("duplicate"));
        expect(
            model.run("link.update", {
                linkId: "y",
                fields: { type: "finish-to-finish" },
            }).ok,
        ).toBe(true);
        expect(model.get("link-by", { id: "y" })?.type).toBe(
            "finish-to-finish",
        );
        expect(model.run("link.remove", { linkId: "x" }).ok).toBe(true);
        expect(model.state.links.map((one) => one.id)).toEqual(["y"]);
        expect(model.run("link.remove", { linkId: "x" })).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/linkId" },
        });
    });

    it("checks a cycle by a walk from the successor only (D8)", () => {
        const tasks = Array.from({ length: 50 }, (_, i) =>
            task(`t${i}`, "2026-12-01", "2026-12-02"),
        );
        const links = Array.from({ length: 49 }, (_, i) =>
            link(`l${i}`, `t${i}`, `t${i + 1}`),
        );
        const model = modelOf([...tasks, summary("s")], links);
        expect(
            model.can("link.add", {
                link: {
                    fromTaskId: "t49",
                    toTaskId: "t0",
                    type: "finish-to-start",
                },
            }),
        ).toBe(false);
        expect(
            model.can("link.add", {
                link: {
                    fromTaskId: "t0",
                    toTaskId: "t49",
                    type: "finish-to-start",
                },
            }),
        ).toBe(true);
    });
});
