// Angular port of the Fragiola UI switch (examples/react/src/components/ui/switch.tsx): the same
// parts, `data-slot`s, classes and palette roles (the `choice` family's `track` and `thumb`), on a
// native `<button role="switch">` (Space and Enter toggle it, as a button's click). Shaped like
// Calendar's Angular checkbox (fragiola/calendar, examples/angular/src/components/ui/checkbox.ts),
// same author and licence.
//
// What differs from the React one, and why:
//   - `checked` / `onCheckedChange` are `[(checked)]` (`[checked]` + `(checkedChange)`, the new
//     state only); unbound, the switch keeps its own state.
//   - The root and the thumb carry Base UI's `data-checked` / `data-unchecked`, so the `choice`
//     classes (the track's `checked` fill, the thumb's `data-checked:translate-x-4`) are the
//     React ones. The thumb is a `span` (React's is a `div`, a button holds phrasing content).
//
//     <button kitSwitch aria-label="Read only" [(checked)]="readonly"><span kitSwitchThumb></span></button>

import {
    booleanAttribute,
    computed,
    Directive,
    inject,
    input,
    model,
} from "@angular/core";
import { choice } from "#/components/families/choice";
import { cn } from "#/lib/cn";

@Directive({
    selector: "button[kitSwitch]",
    exportAs: "kitSwitch",
    host: {
        type: "button",
        role: "switch",
        "data-slot": "switch",
        "[attr.aria-checked]": "checked()",
        "[attr.data-checked]": "checked() ? '' : null",
        "[attr.data-unchecked]": "checked() ? null : ''",
        "[attr.data-disabled]": "disabled() ? '' : null",
        "[disabled]": "disabled()",
        "[class]": "classes()",
        "(click)": "toggle()",
    },
})
export class Switch {
    readonly checked = model(false);
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly class = input<string>();
    protected readonly classes = computed(() =>
        cn(choice.track(), this.class()),
    );

    protected toggle() {
        if (!this.disabled()) this.checked.set(!this.checked());
    }
}

@Directive({
    selector: "[kitSwitchThumb]",
    host: {
        "data-slot": "switch-thumb",
        "[attr.data-checked]": "root.checked() ? '' : null",
        "[attr.data-unchecked]": "root.checked() ? null : ''",
        "[class]": "classes()",
    },
})
export class SwitchThumb {
    readonly class = input<string>();
    protected readonly root = inject(Switch);
    protected readonly classes = computed(() =>
        cn(choice.thumb(), this.class()),
    );
}

/** Both parts of a switch, for a component's `imports`. */
export const SWITCH = [Switch, SwitchThumb] as const;
