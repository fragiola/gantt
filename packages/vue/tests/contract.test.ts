// The primitive contract in Vue (components/primitives.md#in-vue-and-angular), part by part, as
// packages/react's: `as` (a tag) and the `#render` scoped slot (its props, its state and its
// content), the consumer's attributes forwarded (`class` and `style` merged under the structural
// style, listeners after the primitive's), a template ref giving the part's element (`$el`),
// `data-gantt-part` on every element, and no text of its own.
import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { defineComponent, ref } from "vue";
import { baselines } from "../src/baselines";
import { drag } from "../src/drag";
import { linking } from "../src/linking";
import { reorder } from "../src/reorder";
import { COMPONENTS, host, project } from "./gantt";
import { settle } from "./interaction";

const FEATURES = [drag(), linking(), reorder(), baselines()] as const;

/** A part's markup: its attributes (`a`) and its content (`c`) put in. */
type Markup = (a: string, c: string) => string;

/** A chart whose task `a` renders `row` (the others a bare row), or whose scale or links do. */
function chart(parts: {
    root?: Markup;
    scale?: Markup;
    row?: (a: string, c: string) => string;
    links?: Markup;
    link?: Markup;
}): Markup {
    return (a, c) => {
        const root = parts.root?.(a, c) ?? "";
        const scale =
            parts.scale?.(a, c) ??
            `<Gantt.ScaleRow :index="index" v-slot="{ cell }"><Gantt.ScaleCell :cell="cell" /></Gantt.ScaleRow>`;
        const row =
            parts.row?.(a, c) ??
            "<Gantt.Row><Gantt.Cell /><Gantt.TimelineCell /></Gantt.Row>";
        const links = parts.links?.(a, c) ?? "";
        const link = parts.link?.(a, c) ?? `<Gantt.Link :link-id="linkId" />`;
        // the content of the part under test: the root's or the links' beside their own slot
        const own = (part: unknown) => (part ? c : "");
        return `<Gantt.Root :model="model" :host="host" ${root}>
            <template #default>
                <Gantt.Scale v-slot="{ index }">${scale}</Gantt.Scale>
                <Gantt.Rows v-slot="{ task }">
                    <template v-if="task.id === 'a'">${row}</template>
                    <Gantt.Row v-else />
                </Gantt.Rows>
                <Gantt.Links ${links}>
                    <template #default="{ linkId }">${link}</template>
                    ${own(parts.links)}
                </Gantt.Links>
            </template>
            ${own(parts.root)}
        </Gantt.Root>`;
    };
}

/** A part inside task `a`'s timeline cell, or inside its bar. */
const inCell = (part: Markup) =>
    chart({
        row: (a, c) =>
            `<Gantt.Row><Gantt.Cell /><Gantt.TimelineCell>${part(a, c)}</Gantt.TimelineCell></Gantt.Row>`,
    });
const inBar = (part: Markup) =>
    inCell((a, c) => `<Gantt.Bar>${part(a, c)}</Gantt.Bar>`);

interface Case {
    part: string;
    /** the structural style key the part sets */
    structural?: string;
    markup: Markup;
}

const CASES: Case[] = [
    {
        part: "root",
        structural: "overflow",
        markup: chart({ root: (a) => a }),
    },
    {
        part: "scale",
        structural: "position",
        markup: (a, c) =>
            `<Gantt.Root :model="model" :host="host"><Gantt.Scale ${a}>${c}</Gantt.Scale></Gantt.Root>`,
    },
    {
        part: "scale-row",
        structural: "position",
        markup: chart({
            scale: (a, c) =>
                `<Gantt.ScaleRow v-if="index === 0" :index="0" ${a}>${c}</Gantt.ScaleRow>`,
        }),
    },
    {
        part: "scale-cell",
        structural: "position",
        markup: chart({
            scale: (a, c) =>
                `<Gantt.ScaleRow v-if="index === 0" :index="0" v-slot="{ cell }"><Gantt.ScaleCell :cell="cell" ${a}>${c}</Gantt.ScaleCell></Gantt.ScaleRow>`,
        }),
    },
    {
        part: "rows",
        structural: "position",
        markup: (a, c) =>
            `<Gantt.Root :model="model" :host="host"><Gantt.Rows ${a}>${c}</Gantt.Rows></Gantt.Root>`,
    },
    {
        part: "row",
        structural: "position",
        markup: chart({ row: (a, c) => `<Gantt.Row ${a}>${c}</Gantt.Row>` }),
    },
    {
        part: "cell",
        structural: "position",
        markup: chart({
            row: (a, c) =>
                `<Gantt.Row><Gantt.Cell ${a}>${c}</Gantt.Cell></Gantt.Row>`,
        }),
    },
    {
        part: "toggle",
        markup: chart({
            row: (a, c) =>
                `<Gantt.Row><Gantt.Cell><Gantt.Toggle ${a}>${c}</Gantt.Toggle></Gantt.Cell></Gantt.Row>`,
        }),
    },
    {
        part: "timeline-cell",
        structural: "position",
        markup: chart({
            row: (a, c) =>
                `<Gantt.Row><Gantt.TimelineCell ${a}>${c}</Gantt.TimelineCell></Gantt.Row>`,
        }),
    },
    {
        part: "bar",
        structural: "position",
        markup: inCell((a, c) => `<Gantt.Bar ${a}>${c}</Gantt.Bar>`),
    },
    {
        part: "progress",
        structural: "inlineSize",
        markup: inBar((a, c) => `<Gantt.Progress ${a}>${c}</Gantt.Progress>`),
    },
    {
        part: "baseline",
        structural: "position",
        markup: inCell((a, c) => `<Baseline ${a}>${c}</Baseline>`),
    },
    {
        part: "resize-handle",
        markup: inBar(
            (a, c) => `<ResizeHandle edge="end" ${a}>${c}</ResizeHandle>`,
        ),
    },
    {
        part: "progress-handle",
        markup: inBar((a, c) => `<ProgressHandle ${a}>${c}</ProgressHandle>`),
    },
    {
        part: "link-handle",
        markup: inBar(
            (a, c) => `<LinkHandle end="finish" ${a}>${c}</LinkHandle>`,
        ),
    },
    {
        part: "links",
        structural: "position",
        markup: chart({ links: (a) => a }),
    },
    {
        part: "link",
        structural: "pointerEvents",
        markup: chart({
            link: (a, c) =>
                `<Gantt.Link :link-id="linkId" ${a}>${c}</Gantt.Link>`,
        }),
    },
];

function model() {
    const m = project(FEATURES);
    m.run("task.set-baseline", {
        taskId: "a",
        baseline: { start: "2026-12-01", end: "2026-12-02" },
    });
    return m;
}

/** Mounts a template with the test chart's model, host and `extra` in scope. */
async function mounted(template: string, extra: Record<string, unknown> = {}) {
    const wrapper = mount(
        defineComponent({
            components: COMPONENTS,
            setup: () => ({ model: model(), host, ...extra }),
            template,
        }),
        { attachTo: document.body.appendChild(document.createElement("div")) },
    );
    await settle();
    return wrapper.element.parentElement as HTMLElement;
}

const find = (container: Element, part: string) =>
    container.querySelector(`[data-gantt-part="${part}"][data-probe]`) as
        | HTMLElement
        | SVGElement
        | null;

const kebab = (key: string) =>
    key.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`);

describe("the primitive contract", () => {
    for (const c of CASES) {
        describe(c.part, () => {
            it("forwards attributes, merges class and style, gives its element to a template ref, and composes listeners", async () => {
                const order: string[] = [];
                const probe = ref<{ $el: Element } | null>(null);
                const container = await mounted(
                    c.markup(
                        `ref="probe" data-probe aria-describedby="help" class="mine" style="color: red" @click="clicked"`,
                        "",
                    ),
                    { probe, clicked: () => order.push("consumer") },
                );
                const el = find(container, c.part);
                expect(el).not.toBeNull();
                expect(el?.getAttribute("aria-describedby")).toBe("help");
                expect(el?.getAttribute("class")).toContain("mine");
                expect((el as HTMLElement).style.color).toBe("red");
                expect(probe.value?.$el).toBe(el);
                el?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
                expect(order).toEqual(["consumer"]);
            });

            it("renders through `as`, and through the `#render` slot with its props and its state", async () => {
                const asTag = await mounted(
                    c.markup(`data-probe as="section"`, ""),
                );
                expect(find(asTag, c.part)?.tagName.toLowerCase()).toBe(
                    "section",
                );
                const states = vi.fn();
                const slot = await mounted(
                    c.markup(
                        "data-probe",
                        `<template #render="{ props, state, children }"><article v-bind="props" :data-state="seen(state)"><component :is="children" /></article></template>`,
                    ),
                    {
                        seen: (state: unknown) => {
                            states(state);
                            return "";
                        },
                    },
                );
                expect(find(slot, c.part)?.tagName.toLowerCase()).toBe(
                    "article",
                );
                expect(states).toHaveBeenCalledWith(expect.any(Object));
            });

            if (c.structural) {
                it("keeps its structural style over the consumer's", async () => {
                    const key = kebab(c.structural as string);
                    const container = await mounted(
                        c.markup(`data-probe style="${key}: inherit"`, ""),
                    );
                    const el = find(container, c.part) as HTMLElement;
                    expect(el.style.getPropertyValue(key)).not.toBe("inherit");
                });
            }
        });
    }

    it("gives every element a data-gantt-part, and renders no text of its own", async () => {
        const container = await mounted(
            chart({
                row: () => `<Gantt.Row>
                    <Gantt.Cell><Gantt.Toggle /></Gantt.Cell>
                    <Gantt.TimelineCell>
                        <Baseline />
                        <Gantt.Bar>
                            <Gantt.Progress />
                            <ResizeHandle edge="start" />
                            <ResizeHandle edge="end" />
                            <ProgressHandle />
                            <LinkHandle end="start" />
                            <LinkHandle end="finish" />
                        </Gantt.Bar>
                    </Gantt.TimelineCell>
                </Gantt.Row>`,
            })("", ""),
        );
        const all = [...container.querySelectorAll("*")];
        expect(all.length).toBeGreaterThan(20);
        for (const el of all)
            expect(el.getAttribute("data-gantt-part")).not.toBeNull();
        expect(container.textContent?.trim()).toBe("");
        for (const el of all) expect(el.getAttribute("aria-label")).toBeNull();
        const parts = new Set(
            all.map((el) => el.getAttribute("data-gantt-part")),
        );
        expect([...parts].sort()).toEqual(
            [
                "bar",
                "baseline",
                "cell",
                "link",
                "link-handle",
                "links",
                "progress",
                "progress-handle",
                "resize-handle",
                "root",
                "row",
                "rows",
                "scale",
                "scale-cell",
                "scale-row",
                "timeline-cell",
                "toggle",
            ].sort(),
        );
    });

    it("renders the previews only while their gesture runs", async () => {
        const container = await mounted(
            `<Gantt.Root :model="model" :host="host">
                <Gantt.Rows /><Gantt.Links />
                <DragPreview /><LinkPreview /><DropIndicator />
            </Gantt.Root>`,
        );
        for (const part of ["drag-preview", "link-preview", "drop-indicator"]) {
            expect(
                container.querySelector(`[data-gantt-part="${part}"]`),
            ).toBeNull();
        }
    });

    it("renders no link element while the link has no path", async () => {
        // the summary collapsed: both ends of l1 are hidden, so it has no path
        const model = project();
        model.run("task.set-expanded", { taskId: "p", expanded: false });
        expect(model.get("link-path-by", { linkId: "l1" })).toBeUndefined();
        const wrapper = mount(
            defineComponent({
                components: COMPONENTS,
                setup: () => ({ model, host }),
                template: `<Gantt.Root :model="model" :host="host"><svg><Gantt.Link link-id="l1" /></svg></Gantt.Root>`,
            }),
            { attachTo: document.body },
        );
        await settle();
        const container = wrapper.element.parentElement as Element;
        expect(container.querySelector('[data-gantt-part="link"]')).toBeNull();
        expect(container.querySelector("path")).toBeNull();
        model.run("task.set-expanded", { taskId: "p", expanded: true });
        await settle();
        expect(
            container
                .querySelector('[data-gantt-part="link"]')
                ?.getAttribute("d"),
        ).toMatch(/^M/);
        wrapper.unmount();
    });
});
