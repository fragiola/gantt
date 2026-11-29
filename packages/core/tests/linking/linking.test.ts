// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { linking } from "../../src/linking/index";
import { mount, unmountAll } from "../engine/harness";
import { doc, link, summary, task } from "../fixture";

afterEach(unmountAll);

const chart = () => {
    const m = mount(
        doc(
            [
                task("a", "2026-12-01", "2026-12-03"),
                task("b", "2026-12-04", "2026-12-06"),
                summary("s"),
                task("c", "2026-12-02", "2026-12-08", { parentId: "s" }),
            ],
            [link("ca", "c", "a")],
        ),
        { features: [linking()] },
    );
    m.scroll(1100);
    return m;
};

describe("linking() by pointer (D16)", () => {
    it("drags from a finish handle to a bar's nearer end: the ends give the type, one link.add", () => {
        const m = chart();
        const [x, y] = m.at("2026-12-03", 0);
        m.pointer(
            "pointerdown",
            m.part("a", "link-handle", '[data-end="finish"]'),
            x,
            y,
        );
        const [, yb] = m.at("2026-12-04", 1);
        const [xb] = m.at("2026-12-04", 1);
        m.pointer("pointermove", m.root, xb + 10, yb);
        m.flush();
        expect(m.engine.get("link-preview")).toMatchObject({
            fromTaskId: "a",
            fromEnd: "finish",
            toTaskId: "b",
            toEnd: "start",
            refused: false,
        });
        const commands: string[] = [];
        m.model.subscribe((event) => commands.push(event.command));
        m.pointer("pointerup", m.root, xb + 10, yb);
        expect(commands).toEqual(["link.add"]);
        expect(m.model.state.links.at(-1)).toMatchObject({
            fromTaskId: "a",
            toTaskId: "b",
            type: "finish-to-start",
        });
        expect(m.engine.get("link-preview")).toBeUndefined();
    });

    it("takes the finish end past a bar's middle, and marks a refused target (a cycle)", () => {
        const m = chart();
        const [x, y] = m.at("2026-12-01", 0);
        m.pointer(
            "pointerdown",
            m.part("a", "link-handle", '[data-end="start"]'),
            x,
            y,
        );
        const [xc, yc] = m.at("2026-12-07", 3);
        m.pointer("pointermove", m.root, xc, yc);
        m.flush();
        expect(m.engine.get("link-preview")).toMatchObject({
            toTaskId: "c",
            toEnd: "finish",
            refused: true,
        });
        m.pointer("pointerup", m.root, xc, yc);
        expect(m.model.state.links).toHaveLength(1);
    });

    it("never targets a summary or itself, previewing a loose line instead", () => {
        const m = chart();
        const [x, y] = m.at("2026-12-03", 0);
        m.pointer(
            "pointerdown",
            m.part("a", "link-handle", '[data-end="finish"]'),
            x,
            y,
        );
        const [xs, ys] = m.at("2026-12-04", 2);
        m.pointer("pointermove", m.root, xs, ys);
        m.flush();
        const preview = m.engine.get("link-preview");
        expect(preview?.toTaskId).toBeUndefined();
        expect(preview?.points).toHaveLength(2);
        m.pointer("pointerup", m.root, xs, ys);
        expect(m.model.state.links).toHaveLength(1);
    });
});

describe("linking() by keyboard (D16)", () => {
    it("starts with Enter on a bar, picks a row with Up/Down and an end with Left/Right, creates with Enter", () => {
        const m = chart();
        m.engine.run("focus-task", { taskId: "a", column: 1 });
        m.flush();
        m.key("Enter");
        expect(m.engine.get("link-preview")).toMatchObject({
            fromTaskId: "a",
            fromEnd: "finish",
        });
        m.key("ArrowDown");
        expect(m.engine.get("link-preview")).toMatchObject({
            toTaskId: "b",
            toEnd: "start",
        });
        m.key("ArrowDown"); // skips the summary
        expect(m.engine.get("link-preview")).toMatchObject({ toTaskId: "c" });
        m.key("ArrowUp");
        m.key("ArrowRight");
        expect(m.engine.get("link-preview")).toMatchObject({
            toTaskId: "b",
            toEnd: "finish",
        });
        m.key("Enter");
        expect(m.model.state.links.at(-1)).toMatchObject({
            fromTaskId: "a",
            toTaskId: "b",
            type: "finish-to-finish",
        });
    });

    it("cancels with Escape", () => {
        const m = chart();
        m.engine.run("focus-task", { taskId: "a", column: 1 });
        m.flush();
        m.key("Enter");
        m.key("ArrowDown");
        m.key("Escape");
        expect(m.engine.get("link-preview")).toBeUndefined();
        expect(m.model.state.links).toHaveLength(1);
    });
});
