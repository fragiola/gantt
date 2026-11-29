// What the primitives wire, as packages/react's tests: the engine attached to the root, the
// treegrid's roving focus on the cells, the toggle, the gestures' one command and their previews
// (teleported into their layers), the root's events and `v-model:selected`, the gantt ref, and a
// new model keeping the scroll position.
import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import { createGanttRef, useGanttValue } from "../src";
import { drag } from "../src/drag";
import { linking } from "../src/linking";
import { reorder } from "../src/reorder";
import { selection } from "../src/selection";
import { zoom } from "../src/zoom";
import { Chart, COMPONENTS, host, large, PARTS, project, view } from "./gantt";
import { key, part, pointer, rootOf, scroll, settle } from "./interaction";

/** The client x of a day (the list 200 wide, scrolled 1100 px), and the y of row `index`. */
const X0 = Date.UTC(2026, 10, 1);
const at = (day: string, index: number) =>
    [
        ((Date.parse(`${day}T00:00:00Z`) - X0) / 86_400_000) * 40 + 200 - 1100,
        40 + index * 32 + 10,
    ] as const;

/** A row with two list cells, a toggle, the handles and the task's id. */
const FULL = `
    <Gantt.Rows v-slot="{ task }">
        <Gantt.Row>
            <Gantt.Cell><Gantt.Toggle /></Gantt.Cell>
            <Gantt.Cell :column="1" />
            <Gantt.TimelineCell>
                <Gantt.Bar>
                    <ResizeHandle edge="end" />
                    <LinkHandle end="finish" />
                    {{ task.id }}
                </Gantt.Bar>
            </Gantt.TimelineCell>
        </Gantt.Row>
    </Gantt.Rows>`;

async function mounted(component: ReturnType<typeof view>, props = {}) {
    const wrapper = mount(component, { props, attachTo: document.body });
    await settle();
    return { wrapper, root: rootOf(wrapper.element.parentElement as Element) };
}

describe("the root", () => {
    it("is the treegrid, with the column count of its `columns`", async () => {
        const { root } = await mounted(
            view(
                `<Gantt.Root :model="model" :host="host" :columns="2">${FULL}</Gantt.Root>`,
                ["model", "host"],
            ),
            { model: project(), host },
        );
        expect(root.getAttribute("role")).toBe("treegrid");
        expect(root.getAttribute("aria-colcount")).toBe("3");
        expect(root.getAttribute("aria-rowcount")).toBe("6");
        const cells = part(root, "a", "row").querySelectorAll(
            '[role="gridcell"]',
        );
        expect([...cells].map((c) => c.getAttribute("aria-colindex"))).toEqual([
            "1",
            "2",
            "3",
        ]);
    });

    it("creates its model from default-document and features, and gives it through the ref", async () => {
        const gantt = createGanttRef();
        const { wrapper } = await mounted(
            view(
                `<output>{{ gantt.value ? "mounted" : "none" }}</output>
                <Gantt.Root :gantt-ref="gantt" :host="host" :features="features" :default-document="doc">
                    ${PARTS}
                </Gantt.Root>`,
                ["gantt", "host", "features", "doc"],
            ),
            {
                gantt,
                host,
                features: [selection()],
                doc: {
                    version: 1,
                    tasks: [
                        { id: "x", type: "milestone", start: "2026-12-01" },
                    ],
                },
            },
        );
        expect(wrapper.find("output").text()).toBe("mounted");
        expect(gantt.value?.model.get("rows").map((r) => r.taskId)).toEqual([
            "x",
        ]);
        wrapper.unmount();
        expect(gantt.value).toBeNull();
    });

    it("runs selection.set for `v-model:selected`, and tells every change", async () => {
        const model = project([selection()]);
        const selected = ref<readonly string[]>(["a"]);
        const changes: (readonly string[])[] = [];
        const App = defineComponent({
            components: COMPONENTS,
            setup: () => ({
                model,
                host,
                selected,
                onChange: (ids: readonly string[]) => changes.push(ids),
            }),
            template: `<Gantt.Root :model="model" :host="host" v-model:selected="selected" @selected-change="onChange">${PARTS}</Gantt.Root>`,
        });
        const { root } = await mounted(App);
        expect(model.get("selected-task-ids")).toEqual(["a"]);
        expect(part(root, "a", "row").hasAttribute("data-selected")).toBe(true);
        part(root, "b", "bar").click();
        await settle();
        expect(changes.at(-1)).toEqual(["b"]);
        expect(selected.value).toEqual(["b"]);
        selected.value = ["m"];
        await settle();
        expect(model.get("selected-task-ids")).toEqual(["m"]);
        expect(part(root, "m", "row").hasAttribute("data-selected")).toBe(true);
    });

    it("emits task-click and link-click for a press that is not a gesture", async () => {
        const onTask = vi.fn();
        const onLink = vi.fn();
        const { root } = await mounted(
            view(
                `<Gantt.Root :model="model" :host="host" @task-click="onTask" @link-click="onLink">${PARTS}</Gantt.Root>`,
                ["model", "host", "onTask", "onLink"],
            ),
            { model: project(), host, onTask, onLink },
        );
        part(root, "a", "bar").click();
        expect(onTask).toHaveBeenCalledWith(
            expect.objectContaining({ type: "task-click", taskId: "a" }),
        );
        (
            root.querySelector('[data-gantt-part="link"]') as HTMLElement
        ).dispatchEvent(new MouseEvent("click", { bubbles: true }));
        expect(onLink).toHaveBeenCalledWith(
            expect.objectContaining({ type: "link-click", linkId: "l1" }),
        );
    });

    it("keeps the scroll position when its model is replaced", async () => {
        const { wrapper, root } = await mounted(Chart, {
            model: large(500),
            host,
        });
        await scroll(root, 300, 32 * 100);
        await wrapper.setProps({ model: large(500) });
        await settle();
        const next = rootOf(wrapper.element.parentElement as Element);
        expect(next).not.toBe(root);
        expect(next.scrollTop).toBe(3200);
        expect(
            next.querySelector('[data-gantt-part="row"][data-task-id="t100"]'),
        ).not.toBeNull();
    });

    it("reads a value through useGanttValue, re-rendering only when it changes", async () => {
        const model = project([zoom()]);
        const renders = vi.fn();
        const Level = defineComponent({
            setup() {
                const level = useGanttValue(
                    (m: typeof model) => m.get("zoom-level").cellWidth,
                );
                return () => {
                    renders(level.value);
                    return h("output", level.value);
                };
            },
        });
        await mounted(
            defineComponent({
                components: { ...COMPONENTS, Level },
                setup: () => ({ model, host }),
                template: `<Gantt.Root :model="model" :host="host"><Level />${PARTS}</Gantt.Root>`,
            }),
        );
        const before = renders.mock.calls.length;
        model.run("task.update", { taskId: "a", fields: { progress: 1 } });
        await nextTick();
        expect(renders.mock.calls.length).toBe(before);
        expect(model.run("zoom.out", {}).ok).toBe(true);
        await nextTick();
        expect(renders.mock.calls.length).toBe(before + 1);
    });
});

describe("the treegrid", () => {
    it("moves the roving focus over the cells, and expands and collapses from them", async () => {
        const model = project();
        const { root } = await mounted(
            view(
                `<Gantt.Root :model="model" :host="host" :columns="2">${FULL}</Gantt.Root>`,
                ["model", "host"],
            ),
            { model, host },
        );
        const first = part(root, "p", "cell");
        expect(first.tabIndex).toBe(0);
        first.focus();
        await settle();
        await key(first, "ArrowDown");
        expect(document.activeElement).toBe(part(root, "a", "cell"));
        await key(document.activeElement as Element, "End");
        expect(document.activeElement).toBe(part(root, "a", "timeline-cell"));
        await key(document.activeElement as Element, "Home");
        await key(document.activeElement as Element, "ArrowUp");
        await key(document.activeElement as Element, "ArrowLeft");
        expect(model.is("task-expanded", { taskId: "p" })).toBe(false);
        expect(root.querySelectorAll('[data-gantt-part="row"]').length).toBe(2);
        expect(part(root, "p", "row").getAttribute("aria-expanded")).toBe(
            "false",
        );
    });

    it("toggles a summary by pointer", async () => {
        const model = project();
        const { root } = await mounted(Chart, { model, host });
        expect(part(root, "a", "toggle").hasAttribute("data-disabled")).toBe(
            true,
        );
        const toggle = part(root, "p", "toggle");
        expect(toggle.hasAttribute("data-expanded")).toBe(true);
        expect(toggle.getAttribute("aria-hidden")).toBe("true");
        toggle.click();
        await settle();
        expect(model.is("task-expanded", { taskId: "p" })).toBe(false);
        expect(root.querySelectorAll('[data-gantt-part="row"]').length).toBe(2);
    });
});

describe("the gestures", () => {
    const FEATURES = [drag(), linking(), reorder()] as const;

    async function gantt() {
        const model = project(FEATURES);
        const { root } = await mounted(
            view(
                `<Gantt.Root :model="model" :host="host">
                    <Gantt.Scale v-slot="{ index }">
                        <Gantt.ScaleRow :index="index" v-slot="{ cell }">
                            <Gantt.ScaleCell :cell="cell" />
                        </Gantt.ScaleRow>
                    </Gantt.Scale>
                    ${FULL}
                    <Gantt.Links v-slot="{ linkId }"><Gantt.Link :link-id="linkId" /></Gantt.Links>
                    <DragPreview v-slot="{ preview }">{{ preview.start }} → {{ preview.end }}</DragPreview>
                    <LinkPreview />
                    <DropIndicator />
                </Gantt.Root>`,
                ["model", "host"],
            ),
            { model, host },
        );
        await scroll(root, 1100, 0);
        return { model, root };
    }

    it("drags a bar: the bar, its preview and its summary follow; the drop runs one command", async () => {
        const { model, root } = await gantt();
        const commands: string[] = [];
        model.subscribe((event) => commands.push(event.command));
        const [x, y] = at("2026-12-01", 1);
        await pointer("pointerdown", part(root, "a", "bar"), x + 5, y);
        await pointer("pointermove", root, x + 85, y);
        const bar = part(root, "a", "bar");
        expect(bar.hasAttribute("data-dragging")).toBe(true);
        expect(bar.style.insetInlineStart).toBe("1280px");
        // the summary spans its moved child: 2026-12-03 → 2026-12-05
        expect(part(root, "p", "bar").style.inlineSize).toBe("80px");
        const preview = root.querySelector(
            '[data-gantt-part="rows"] > [data-gantt-part="drag-preview"]',
        );
        expect(preview?.textContent).toBe("2026-12-03 → 2026-12-05");
        expect(commands).toEqual([]);
        await pointer("pointerup", root, x + 85, y);
        expect(commands).toEqual(["task.move"]);
        expect(model.get("task-by", { id: "a" })?.start).toBe("2026-12-03");
        expect(
            root.querySelector('[data-gantt-part="drag-preview"]'),
        ).toBeNull();
    });

    it("resizes from a resize handle", async () => {
        const { model, root } = await gantt();
        const [x, y] = at("2026-12-03", 1);
        await pointer(
            "pointerdown",
            part(root, "a", "resize-handle"),
            x - 1,
            y,
        );
        await pointer("pointermove", root, x + 79, y);
        await pointer("pointerup", root, x + 79, y);
        expect(model.get("task-by", { id: "a" })?.end).toBe("2026-12-05");
    });

    it("draws a link from a link handle, its preview in the links' layer", async () => {
        const { model, root } = await gantt();
        const [x, y] = at("2026-12-05", 2);
        await pointer("pointerdown", part(root, "b", "link-handle"), x - 1, y);
        const [mx, my] = at("2026-12-07", 3);
        await pointer("pointermove", root, mx, my);
        const preview = root.querySelector(
            '[data-gantt-part="links"] [data-gantt-part="link-preview"]',
        );
        expect(preview?.getAttribute("d")).toMatch(/^M/);
        expect(preview?.namespaceURI).toBe("http://www.w3.org/2000/svg");
        await pointer("pointerup", part(root, "m", "bar"), mx, my);
        expect(model.get("task-links-by", { taskId: "m" })).toHaveLength(1);
    });

    it("drags a row by its cell, showing the drop indicator", async () => {
        const { model, root } = await gantt();
        const [, y] = at("2026-12-01", 3);
        await pointer("pointerdown", part(root, "m", "cell"), 20, y);
        await pointer("pointermove", root, 20, 40 + 32 * 1 + 4);
        const indicator = root.querySelector(
            '[data-gantt-part="drop-indicator"]',
        );
        expect(indicator?.getAttribute("data-drop-position")).toBe("before");
        await pointer("pointerup", root, 20, 40 + 32 * 1 + 4);
        expect(model.get("children-by", { taskId: "p" })).toEqual([
            "m",
            "a",
            "b",
        ]);
    });

    it("grabs and moves a bar by keyboard", async () => {
        const { model, root } = await gantt();
        const cell = part(root, "a", "timeline-cell");
        cell.focus();
        await settle();
        await key(cell, " ");
        expect(part(root, "a", "bar").hasAttribute("data-grabbed")).toBe(true);
        await key(cell, "ArrowRight");
        await key(cell, "Enter");
        expect(model.get("task-by", { id: "a" })?.start).toBe("2026-12-02");
    });
});
