import {
    afterNextRender,
    Component,
    computed,
    type ElementRef,
    effect,
    Injector,
    inject,
    input,
    type OnInit,
    output,
    runInInjectionContext,
    type Signal,
    signal,
    viewChild,
} from "@angular/core";
import type { GanttModel } from "@fragiola/gantt-angular";
import { LucideTrash2 } from "@lucide/angular";
import type { Types } from "../_kit/data";
import { nameOf } from "../_kit/format";
import { injectModelValue } from "../_kit/model";
import * as styles from "./styles";

// the link's ends, read again after every commit (empty once it is removed)
const endsOf = (m: GanttModel<Types>, linkId: string | null) => {
    const one = linkId ? m.get("link-by", { id: linkId }) : undefined;
    return one
        ? `${nameOf(m.get("task-by", { id: one.fromTaskId }))} to ${nameOf(m.get("task-by", { id: one.toTaskId }))}`
        : "";
};

// The selected link and its delete button. It fills the toolbar it sits on:
// `<div [linkBar]="model" [linkId]="selected()" (done)="done()">`.
@Component({
    selector: "[linkBar]",
    imports: [LucideTrash2],
    template: `
        <p role="status" [class]="styles.title">{{ text() ? "Link from " + text() : "Click a link to select it." }}</p>
        @if (text()) {
            <button
                #button
                type="button"
                [attr.aria-label]="'Delete link from ' + text()"
                [class]="styles.button"
                (click)="remove()"
            >
                <svg lucideTrash2 [class]="styles.icon"></svg>Delete link
            </button>
        }
    `,
})
export class LinkBar implements OnInit {
    readonly linkBar = input.required<GanttModel<Types>>();
    readonly linkId = input<string | null>(null);
    readonly done = output();
    protected readonly styles = styles;
    private readonly injector = inject(Injector);
    private readonly button =
        viewChild<ElementRef<HTMLButtonElement>>("button");
    /** the model's links, again after every commit */
    private links: Signal<unknown> = signal(undefined);
    protected readonly text = computed(() => {
        this.links();
        return endsOf(this.linkBar(), this.linkId());
    });

    constructor() {
        // a selected link's button takes the focus, and Delete removes the link
        effect((onCleanup) => {
            if (!this.text()) return;
            const onKey = (event: KeyboardEvent) => {
                const linkId = this.linkId();
                if (event.key === "Delete" && linkId) {
                    this.linkBar().run("link.remove", { linkId });
                    this.done.emit();
                }
            };
            window.addEventListener("keydown", onKey);
            onCleanup(() => window.removeEventListener("keydown", onKey));
            // once rendered, the button is there
            afterNextRender(() => this.button()?.nativeElement.focus(), {
                injector: this.injector,
            });
        });
    }

    // the model is an input: read once it is set
    ngOnInit(): void {
        this.links = runInInjectionContext(this.injector, () =>
            injectModelValue(this.linkBar(), (m) => m.state.links),
        );
    }

    protected remove(): void {
        const linkId = this.linkId();
        if (linkId) this.linkBar().run("link.remove", { linkId });
        this.done.emit();
    }
}
