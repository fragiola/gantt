// Angular port of the Fragiola UI tooltip (examples/react/src/components/ui/tooltip.tsx): the same
// parts, `data-slot`s, classes and palette roles (the `popup` family's `tooltip` member). Its
// placement is Calendar's Angular popover's (fragiola/calendar,
// examples/angular/src/components/ui/popover.ts, `place`), same author and licence.
//
// What differs from the React one, and why:
//   - The root is a directive with no element of its own (`<ng-container kitTooltip>`), the
//     trigger a directive on your element (`kitTooltipTrigger`, React's `render`), the content a
//     component whose element is the popup (`role="tooltip"`, `data-open`): it moves to <body>
//     while open (the portal) and is placed against the trigger there (`side`, `align`, their
//     offsets, 5px of collision padding); closed, it is hidden in place.
//   - It opens on hover after a delay (600 ms, Base UI's) and at once on focus, and closes on
//     leave, blur and Escape; the trigger is described by the popup while it is open. One
//     tooltip is open at a time: another one opening closes it (the provider's grouping).
//
//     <ng-container kitTooltip>
//         <span kitTooltipTrigger></span>
//         <kit-tooltip-content>Build</kit-tooltip-content>
//     </ng-container>

import {
    afterRenderEffect,
    Component,
    computed,
    DestroyRef,
    Directive,
    ElementRef,
    effect,
    inject,
    input,
    signal,
    untracked,
} from "@angular/core";
import { popup } from "#/components/families/popup";
import { cn } from "#/lib/cn";

/** Where a floating box goes against its anchor. */
interface Placement {
    side: "top" | "bottom";
    align: "start" | "center" | "end";
    sideOffset: number;
    alignOffset: number;
}

/** Base UI's collision padding (POSITIONER_DEFAULTS). */
const PADDING = 5;

/** Base UI's hover delay before a tooltip opens. */
const DELAY = 600;

/**
 * Places `floating` (fixed) against `anchor`: on its side (the other one when it does not fit),
 * aligned on the inline axis, kept `PADDING` inside the viewport. Sets `data-side`.
 */
function place(anchor: HTMLElement, floating: HTMLElement, at: Placement) {
    const view = floating.ownerDocument.defaultView;
    if (!view) return;
    const box = anchor.getBoundingClientRect();
    const rtl = view.getComputedStyle(anchor).direction === "rtl";
    floating.style.position = "fixed";
    floating.style.top = "0px";
    floating.style.left = "0px";
    const size = floating.getBoundingClientRect();
    const below = view.innerHeight - box.bottom - at.sideOffset;
    const above = box.top - at.sideOffset;
    const side =
        at.side === "bottom"
            ? below < size.height && above > below
                ? "top"
                : "bottom"
            : above < size.height && below > above
              ? "bottom"
              : "top";
    const start = rtl ? box.right - size.width : box.left;
    const end = rtl ? box.left : box.right - size.width;
    const center = box.left + (box.width - size.width) / 2;
    const left =
        (at.align === "start" ? start : at.align === "end" ? end : center) +
        (rtl ? -1 : 1) * at.alignOffset;
    const top =
        side === "bottom"
            ? box.bottom + at.sideOffset
            : box.top - at.sideOffset - size.height;
    const clamp = (value: number, max: number) =>
        Math.max(PADDING, Math.min(value, max - PADDING));
    floating.style.left = `${clamp(left, view.innerWidth - size.width)}px`;
    floating.style.top = `${Math.max(PADDING, top)}px`;
    floating.setAttribute("data-side", side);
    floating.setAttribute("data-align", at.align);
}

let tooltips = 0;

/** The tooltip that is open, so that another one opening closes it. */
let shown: Tooltip | undefined;

/** The tooltip's state: no element of its own. */
@Directive({ selector: "[kitTooltip]", exportAs: "kitTooltip" })
export class Tooltip {
    readonly contentId = `kit-tooltip-${++tooltips}`;
    readonly open = signal(false);
    /** the trigger's element, set by `kitTooltipTrigger` */
    readonly trigger = signal<HTMLElement | undefined>(undefined);
    private timer: ReturnType<typeof setTimeout> | undefined;

    constructor() {
        inject(DestroyRef).onDestroy(() => {
            clearTimeout(this.timer);
            if (shown === this) shown = undefined;
        });
    }

    /** Opens it, after the hover delay unless `now`. */
    show(now = false) {
        clearTimeout(this.timer);
        const open = () => {
            if (shown && shown !== this) shown.hide();
            shown = this;
            this.open.set(true);
        };
        if (now) open();
        else this.timer = setTimeout(open, DELAY);
    }

    hide() {
        clearTimeout(this.timer);
        if (shown === this) shown = undefined;
        this.open.set(false);
    }
}

function injectTooltip(part: string): Tooltip {
    const tooltip = inject(Tooltip, { optional: true });
    if (!tooltip) throw new Error(`${part} must be inside [kitTooltip]`);
    return tooltip;
}

/** The element the tooltip tells about: hovering or focusing it opens the tooltip. */
@Directive({
    selector: "[kitTooltipTrigger]",
    host: {
        "data-slot": "tooltip-trigger",
        "[attr.aria-describedby]": "tooltip.open() ? tooltip.contentId : null",
        "[attr.data-popup-open]": "tooltip.open() ? '' : null",
        "(pointerenter)": "tooltip.show()",
        "(pointerleave)": "tooltip.hide()",
        "(focus)": "tooltip.show(true)",
        "(blur)": "tooltip.hide()",
        "(keydown.escape)": "tooltip.hide()",
    },
})
export class TooltipTrigger {
    protected readonly tooltip = injectTooltip("[kitTooltipTrigger]");

    constructor() {
        const element: HTMLElement = inject(ElementRef).nativeElement;
        this.tooltip.trigger.set(element);
        inject(DestroyRef).onDestroy(() => {
            if (untracked(this.tooltip.trigger) === element) {
                this.tooltip.trigger.set(undefined);
            }
        });
    }
}

/** The popup: in <body>, against the trigger, while the tooltip is open. */
@Component({
    selector: "kit-tooltip-content",
    host: {
        role: "tooltip",
        "data-slot": "tooltip-content",
        "[id]": "tooltip.contentId",
        "[hidden]": "!tooltip.open()",
        "[attr.data-open]": "tooltip.open() ? '' : null",
        "[attr.data-closed]": "tooltip.open() ? null : ''",
        "[class]": "classes()",
    },
    template: "<ng-content />",
})
export class TooltipContent {
    readonly align = input<Placement["align"]>("center");
    readonly alignOffset = input(0);
    readonly side = input<Placement["side"]>("top");
    readonly sideOffset = input(4);
    readonly class = input<string>();
    protected readonly tooltip = injectTooltip("kit-tooltip-content");
    protected readonly classes = computed(() =>
        cn(popup.tooltip(), "z-50", this.class()),
    );
    private readonly element: HTMLElement = inject(ElementRef).nativeElement;

    constructor() {
        const document = this.element.ownerDocument;
        effect(() => {
            // the portal: the popup leaves the place it was declared in for <body>
            if (this.tooltip.open()) document.body.append(this.element);
        });
        afterRenderEffect(() => {
            const trigger = this.tooltip.trigger();
            if (!trigger || !this.tooltip.open()) return;
            place(trigger, this.element, {
                side: this.side(),
                align: this.align(),
                sideOffset: this.sideOffset(),
                alignOffset: this.alignOffset(),
            });
        });
        // the popup lives in <body> once opened: it leaves with the tooltip
        inject(DestroyRef).onDestroy(() => this.element.remove());
    }
}

/** Every part of a tooltip, for a component's `imports`. */
export const TOOLTIP = [Tooltip, TooltipTrigger, TooltipContent] as const;
