// @vitest-environment jsdom
// Shaped like Calendar's (fragiola/calendar, examples/vue/tests/kit.test.ts), same author and licence.

import { mount } from "@vue/test-utils";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import { Clickable } from "#/components/atoms/clickable";
import { Input } from "#/components/atoms/fields";
import { Dialog } from "#/components/ui/dialog";
import { Field } from "#/components/ui/field";
import { SegmentedControl } from "#/components/ui/segmented-control";
import { Switch } from "#/components/ui/switch";
import { Tooltip } from "#/components/ui/tooltip";

// The Vue kit renders what the React kit does: the same roles, accessible names, `data-slot`s and
// `data-*` state (the shared e2e specs reach the examples through roles and names), and the dialog's
// portal comes and goes as the embed's overlay promotion expects.

beforeAll(() => {
    // what jsdom lacks and the primitives measure with
    globalThis.ResizeObserver ??= class {
        observe() {}
        unobserve() {}
        disconnect() {}
    };
    globalThis.PointerEvent ??= MouseEvent as typeof PointerEvent;
    Element.prototype.scrollIntoView ??= () => {};
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.releasePointerCapture ??= () => {};
});

const mounted: { unmount(): void }[] = [];
afterEach(() => {
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    document.body.innerHTML = "";
});

async function settle() {
    for (let i = 0; i < 4; i++) await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await nextTick();
}

/** Mounts `render` into the page and waits for the portals to render. */
async function render(render: () => ReturnType<typeof h>) {
    const host = document.createElement("div");
    document.body.append(host);
    const wrapper = mount(defineComponent({ render }), { attachTo: host });
    mounted.push(wrapper);
    await settle();
    return wrapper;
}

const $ = (selector: string) => document.querySelector<HTMLElement>(selector);

describe("Dialog", () => {
    const open = ref(false);
    const dialog = () =>
        h(
            Dialog.Root,
            {
                open: open.value,
                "onUpdate:open": (next: boolean) => {
                    open.value = next;
                },
            },
            {
                default: () => [
                    h(Dialog.Trigger, null, { default: () => "Open" }),
                    h(Dialog.Portal, null, {
                        default: () => [
                            h(Dialog.Backdrop),
                            h(Dialog.Content, null, {
                                default: () => [
                                    h(Dialog.Header, null, {
                                        default: () => [
                                            h(Dialog.Title, null, {
                                                default: () => "Edit task",
                                            }),
                                            h(Dialog.Description, null, {
                                                default: () => "Build",
                                            }),
                                        ],
                                    }),
                                    h(Dialog.Footer, null, {
                                        default: () =>
                                            h(
                                                Dialog.Close,
                                                { asChild: true },
                                                {
                                                    default: () =>
                                                        h(
                                                            Clickable.Button,
                                                            {
                                                                variant:
                                                                    "outline",
                                                            },
                                                            {
                                                                default: () =>
                                                                    "Cancel",
                                                            },
                                                        ),
                                                },
                                            ),
                                    }),
                                ],
                            }),
                        ],
                    }),
                ],
            },
        );

    it("teleports a dialog-portal into <body> only while it is open", async () => {
        open.value = false;
        await render(dialog);
        expect($('[data-slot="dialog-trigger"]')?.textContent).toBe("Open");
        expect($('[data-slot="dialog-portal"]')).toBeNull();

        $('[data-slot="dialog-trigger"]')?.click();
        await settle();
        const portal = $('body > [data-slot="dialog-portal"]');
        expect(portal).not.toBeNull();
        const content = portal?.querySelector('[role="dialog"]');
        expect(content?.getAttribute("data-slot")).toBe("dialog-content");
        const title = portal?.querySelector('[data-slot="layer-title"]');
        expect(title?.tagName).toBe("H2");
        expect(content?.getAttribute("aria-labelledby")).toBe(title?.id);
        expect(
            portal?.querySelector('[data-slot="layer-backdrop"]'),
        ).not.toBeNull();

        const cancel = [...(portal?.querySelectorAll("button") ?? [])].find(
            (button) => button.textContent === "Cancel",
        );
        expect(cancel?.getAttribute("data-slot")).toBe("layer-close");
        cancel?.click();
        await settle();
        expect(open.value).toBe(false);
        expect($('[data-slot="dialog-portal"]')).toBeNull();
    });
});

describe("Field and Input", () => {
    it("names the input by its label, and v-model binds its text", async () => {
        const title = ref("");
        await render(() =>
            h(Field.Root, null, {
                default: () => [
                    h(Field.Label, null, { default: () => "Title" }),
                    h(Field.Row, null, {
                        default: () =>
                            h(Field.Body, null, {
                                default: () =>
                                    h(Input, {
                                        modelValue: title.value,
                                        "onUpdate:modelValue": (
                                            next: string,
                                        ) => {
                                            title.value = next;
                                        },
                                    }),
                            }),
                    }),
                ],
            }),
        );
        const input = $('[data-slot="input"]') as HTMLInputElement;
        expect($('[data-slot="field-label"]')?.getAttribute("for")).toBe(
            input.id,
        );
        input.value = "Design sync";
        input.dispatchEvent(new Event("input"));
        expect(title.value).toBe("Design sync");
    });
});

describe("SegmentedControl", () => {
    it("is a radio group whose checked radio is current", async () => {
        const zone = ref("ny");
        await render(() =>
            h(
                SegmentedControl.Root,
                {
                    "aria-label": "Display time zone",
                    modelValue: zone.value,
                    "onUpdate:modelValue": (next: string) => {
                        zone.value = next;
                    },
                },
                {
                    default: () =>
                        ["ny", "london"].map((value) =>
                            h(
                                SegmentedControl.Item,
                                { key: value, value },
                                { default: () => value },
                            ),
                        ),
                },
            ),
        );
        expect($('[role="radiogroup"]')?.getAttribute("aria-label")).toBe(
            "Display time zone",
        );
        const radios = document.querySelectorAll<HTMLElement>('[role="radio"]');
        expect(radios).toHaveLength(2);
        expect(radios[0]?.getAttribute("aria-checked")).toBe("true");
        expect(radios[0]?.hasAttribute("data-active")).toBe(true);
        radios[1]?.click();
        await settle();
        expect(zone.value).toBe("london");
        expect(radios[1]?.hasAttribute("data-active")).toBe(true);
    });
});

describe("Switch", () => {
    it("is a switch with Base UI's state attributes, named by its aria-label", async () => {
        const on = ref(true);
        await render(() =>
            h(
                Switch.Root,
                {
                    "aria-label": "Read only",
                    checked: on.value,
                    onCheckedChange: (next: boolean) => {
                        on.value = next;
                    },
                },
                { default: () => h(Switch.Thumb) },
            ),
        );
        const toggle = $('[role="switch"]');
        expect(toggle?.getAttribute("aria-label")).toBe("Read only");
        expect(toggle?.getAttribute("data-slot")).toBe("switch");
        expect(toggle?.getAttribute("aria-checked")).toBe("true");
        expect(toggle?.hasAttribute("data-checked")).toBe(true);
        const thumb = $('[data-slot="switch-thumb"]');
        expect(thumb?.hasAttribute("data-checked")).toBe(true);
        toggle?.click();
        await settle();
        expect(on.value).toBe(false);
        expect(toggle?.hasAttribute("data-unchecked")).toBe(true);
        expect(thumb?.hasAttribute("data-unchecked")).toBe(true);
    });
});

describe("Tooltip", () => {
    it("shows its content as a tooltip of its trigger while open", async () => {
        const open = ref(false);
        await render(() =>
            h(Tooltip.Provider, null, {
                default: () =>
                    h(
                        Tooltip.Root,
                        {
                            open: open.value,
                            "onUpdate:open": (next: boolean) => {
                                open.value = next;
                            },
                        },
                        {
                            default: () => [
                                h(
                                    Tooltip.Trigger,
                                    { asChild: true },
                                    { default: () => h("span", "Build") },
                                ),
                                h(Tooltip.Content, null, {
                                    default: () => "Dec 7 – Dec 11",
                                }),
                            ],
                        },
                    ),
            }),
        );
        const trigger = $('[data-slot="tooltip-trigger"]');
        expect(trigger?.tagName).toBe("SPAN");
        expect($('[data-slot="tooltip-content"]')).toBeNull();

        open.value = true;
        await settle();
        const content = $('[data-slot="tooltip-content"]');
        expect(content?.textContent).toContain("Dec 7 – Dec 11");
        const tooltip = $('[role="tooltip"]');
        expect(tooltip?.textContent).toContain("Dec 7 – Dec 11");
        expect(trigger?.getAttribute("aria-describedby")).toBe(tooltip?.id);
    });
});
