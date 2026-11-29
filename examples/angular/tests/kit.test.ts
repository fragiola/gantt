// @vitest-environment jsdom
// From Calendar (fragiola/calendar, examples/angular/tests/kit.test.ts), same author and licence.

import { Component, signal, type Type } from "@angular/core";
import { type ComponentFixture, TestBed } from "@angular/core/testing";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { Button } from "#/components/atoms/clickable";
import { Input } from "#/components/atoms/fields";
import { DIALOG } from "#/components/ui/dialog";
import { FIELD_PARTS } from "#/components/ui/field";
import { SEGMENTED_CONTROL } from "#/components/ui/segmented-control";
import { SWITCH } from "#/components/ui/switch";
import { TOOLTIP } from "#/components/ui/tooltip";

// The Angular kit renders what the React kit does: the same roles, accessible names, `data-slot`s
// and `data-*` state (the shared e2e specs reach the examples through roles and names), and the
// dialog's portal comes and goes as the embed's overlay promotion expects. Zoneless, as the app.

beforeAll(() => {
    // what jsdom lacks and the kit measures with
    globalThis.ResizeObserver ??= class {
        observe() {}
        unobserve() {}
        disconnect() {}
    };
    globalThis.PointerEvent ??= MouseEvent as typeof PointerEvent;
    Element.prototype.scrollIntoView ??= () => {};
});

const fixtures: ComponentFixture<unknown>[] = [];
afterEach(() => {
    for (const fixture of fixtures.splice(0)) fixture.destroy();
    document.body.innerHTML = "";
});

/** Renders a host component into the page and waits for its render. */
async function render<T>(component: Type<T>): Promise<ComponentFixture<T>> {
    const fixture = TestBed.createComponent(component);
    fixtures.push(fixture as ComponentFixture<unknown>);
    document.body.append(fixture.nativeElement as HTMLElement);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    return fixture;
}

async function settle(fixture: ComponentFixture<unknown>) {
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await fixture.whenStable();
}

const $ = (selector: string) => document.querySelector<HTMLElement>(selector);

function key(element: Element | null, name: string) {
    element?.dispatchEvent(
        new KeyboardEvent("keydown", { key: name, bubbles: true }),
    );
}

describe("Dialog", () => {
    @Component({
        imports: [Button, DIALOG, FIELD_PARTS, Input],
        template: `
            <ng-template kitDialog [(open)]="open">
                <div kitDialogBackdrop></div>
                <kit-dialog-content>
                    <div kitDialogHeader>
                        <h2 kitDialogTitle>Edit task</h2>
                        <p kitDialogDescription>Build</p>
                    </div>
                    <div kitField>
                        <label kitFieldLabel>Title</label>
                        <input kitInput autofocus />
                    </div>
                    <div kitDialogFooter>
                        <button kitButton variant="outline" kitDialogClose>Cancel</button>
                    </div>
                </kit-dialog-content>
            </ng-template>
        `,
    })
    class Host {
        readonly open = signal(false);
    }

    it("renders a dialog-portal in <body> only while it is open", async () => {
        const fixture = await render(Host);
        expect($('[data-slot="dialog-portal"]')).toBeNull();
        fixture.componentInstance.open.set(true);
        await settle(fixture);
        const portal = $('[data-slot="dialog-portal"]');
        expect(portal?.parentElement).toBe(document.body);
        const dialog = portal?.querySelector('[role="dialog"]');
        expect(dialog?.getAttribute("data-slot")).toBe("dialog-content");
        expect(dialog?.getAttribute("aria-modal")).toBe("true");
        expect(
            document.getElementById(
                dialog?.getAttribute("aria-labelledby") ?? "",
            )?.textContent,
        ).toBe("Edit task");
        expect(
            document.getElementById(
                dialog?.getAttribute("aria-describedby") ?? "",
            )?.textContent,
        ).toBe("Build");
        expect(portal?.querySelector('[data-slot="layer-backdrop"]')).not.toBe(
            null,
        );
        $('[data-slot="clickable-button"][aria-label="Close"]')?.click();
        await settle(fixture);
        expect(fixture.componentInstance.open()).toBe(false);
        expect($('[data-slot="dialog-portal"]')).toBeNull();
    });

    it("focuses its [autofocus] element, and closes on Escape and on Cancel", async () => {
        const fixture = await render(Host);
        fixture.componentInstance.open.set(true);
        await settle(fixture);
        const input = $('[data-slot="input"]');
        expect(document.activeElement).toBe(input);
        key(input, "Escape");
        await settle(fixture);
        expect(fixture.componentInstance.open()).toBe(false);
        fixture.componentInstance.open.set(true);
        await settle(fixture);
        [...document.querySelectorAll<HTMLElement>("button")]
            .find((button) => button.textContent === "Cancel")
            ?.click();
        await settle(fixture);
        expect($('[data-slot="dialog-portal"]')).toBeNull();
    });
});

describe("Field and Input", () => {
    it("names the input by its label, and [(value)] binds its text", async () => {
        @Component({
            imports: [FIELD_PARTS, Input],
            template: `
                <div kitField>
                    <label kitFieldLabel>Title</label>
                    <div kitFieldRow><div kitFieldBody><input kitInput [(value)]="title" /></div></div>
                </div>
            `,
        })
        class Host {
            readonly title = signal("Standup");
        }
        const fixture = await render(Host);
        const input = $('[data-slot="input"]') as HTMLInputElement;
        const label = $('[data-slot="field-label"]') as HTMLLabelElement;
        expect(label.htmlFor).toBe(input.id);
        expect(input.id).toBeTruthy();
        expect(input.value).toBe("Standup");
        input.value = "Retro";
        input.dispatchEvent(new Event("input"));
        expect(fixture.componentInstance.title()).toBe("Retro");
        expect($('[data-slot="field-row"]')).not.toBeNull();
    });
});

describe("SegmentedControl", () => {
    @Component({
        imports: [SEGMENTED_CONTROL],
        template: `
            <div kitSegmentedControl aria-label="Zone" [(value)]="zone">
                <button kitSegmentedControlItem value="ny">New York</button>
                <button kitSegmentedControlItem value="london">London</button>
                <button kitSegmentedControlItem value="tokyo">Tokyo</button>
            </div>
        `,
    })
    class Host {
        readonly zone = signal<string | null>("ny");
    }

    it("is a radio group whose checked radio is current and the one tab stop", async () => {
        const fixture = await render(Host);
        const group = $('[role="radiogroup"]');
        expect(group?.getAttribute("data-slot")).toBe("segmented-control");
        const radios = [
            ...document.querySelectorAll<HTMLElement>('[role="radio"]'),
        ];
        expect(
            radios.map((radio) => radio.getAttribute("aria-checked")),
        ).toEqual(["true", "false", "false"]);
        expect(radios.map((radio) => radio.tabIndex)).toEqual([0, -1, -1]);
        expect(radios[0]?.hasAttribute("data-active")).toBe(true);
        radios[1]?.click();
        await settle(fixture);
        expect(fixture.componentInstance.zone()).toBe("london");
        expect(radios[1]?.getAttribute("aria-checked")).toBe("true");
        expect(radios.map((radio) => radio.tabIndex)).toEqual([-1, 0, -1]);
    });

    it("moves the check and the focus with the arrows, wrapping", async () => {
        const fixture = await render(Host);
        const radios = [
            ...document.querySelectorAll<HTMLElement>('[role="radio"]'),
        ];
        radios[0]?.focus();
        key(radios[0] ?? null, "ArrowLeft");
        await settle(fixture);
        expect(fixture.componentInstance.zone()).toBe("tokyo");
        expect(document.activeElement).toBe(radios[2]);
        key(radios[2] ?? null, "ArrowRight");
        await settle(fixture);
        expect(fixture.componentInstance.zone()).toBe("ny");
    });
});

describe("Switch", () => {
    @Component({
        imports: [SWITCH],
        template: `<button kitSwitch aria-label="Read only" [(checked)]="on"><span kitSwitchThumb></span></button>`,
    })
    class Host {
        readonly on = signal(false);
    }

    it("is a switch with Base UI's state attributes, and [(checked)] binds it", async () => {
        const fixture = await render(Host);
        const box = $('[data-slot="switch"]');
        expect(box?.getAttribute("role")).toBe("switch");
        expect(box?.getAttribute("aria-label")).toBe("Read only");
        expect(box?.getAttribute("aria-checked")).toBe("false");
        expect(box?.hasAttribute("data-unchecked")).toBe(true);
        box?.click();
        await settle(fixture);
        expect(fixture.componentInstance.on()).toBe(true);
        expect(box?.getAttribute("aria-checked")).toBe("true");
        expect(
            $('[data-slot="switch-thumb"]')?.hasAttribute("data-checked"),
        ).toBe(true);
    });
});

describe("Tooltip", () => {
    @Component({
        imports: [TOOLTIP],
        template: `
            <ng-container kitTooltip>
                <button kitTooltipTrigger>Build</button>
                <kit-tooltip-content>Dec 7 – Dec 11</kit-tooltip-content>
            </ng-container>
        `,
    })
    class Host {}

    it("is a tooltip in <body> while its trigger is focused, describing it", async () => {
        const fixture = await render(Host);
        const trigger = $('[data-slot="tooltip-trigger"]');
        const tooltip = () => $('[role="tooltip"]');
        expect(tooltip()?.hidden).toBe(true);
        trigger?.focus();
        await settle(fixture);
        expect(tooltip()?.hidden).toBe(false);
        expect(tooltip()?.parentElement).toBe(document.body);
        expect(trigger?.getAttribute("aria-describedby")).toBe(tooltip()?.id);
        expect(tooltip()?.textContent).toContain("Dec 7");
        trigger?.blur();
        await settle(fixture);
        expect(tooltip()?.hidden).toBe(true);
    });
});
