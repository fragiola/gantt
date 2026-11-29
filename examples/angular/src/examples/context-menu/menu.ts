import {
    afterNextRender,
    Component,
    DestroyRef,
    type ElementRef,
    effect,
    Injector,
    inject,
    input,
    output,
    untracked,
    viewChild,
} from "@angular/core";
import type { GanttModel } from "@fragiola/gantt-angular";
import type { Types } from "../_kit/data";
import * as styles from "./styles";

/** Where the menu opens and for which task. */
export interface MenuAt {
    readonly taskId: string;
    readonly x: number;
    readonly y: number;
    /** the element focus goes back to on close */
    readonly from: HTMLElement | null;
}

/** An item: its label and the commands it runs (asked to `model.can` first). */
export interface MenuItem {
    readonly label: string;
    readonly commands: (
        taskId: string,
    ) => { command: string; payload: unknown }[];
}

// A context menu, as app code: a list of the app's actions at the pointer (or at the focused cell),
// each run through the model and disabled when the model would refuse it. The ARIA menu pattern:
// focus on the first item, Up and Down between them, Escape (or a click outside) closes it and puts
// the focus back where it was.
@Component({
    selector: "task-menu",
    host: { class: "contents" },
    template: `
        @if (at(); as at) {
            <div
                #menu
                role="menu"
                aria-label="Task actions"
                [class]="styles.menu"
                [style]="{ 'inset-inline-start': at.x + 'px', 'inset-block-start': at.y + 'px' }"
                (keydown)="onKeydown($event)"
            >
                @for (item of entriesOf(at); track item.label) {
                    <button
                        type="button"
                        role="menuitem"
                        tabindex="-1"
                        [disabled]="!item.can"
                        [class]="styles.menuItem"
                        (click)="run(item.commands)"
                    >{{ item.label }}</button>
                }
            </div>
        }
    `,
})
export class TaskMenu {
    readonly model = input.required<GanttModel<Types>>();
    readonly at = input.required<MenuAt | null>();
    readonly items = input.required<readonly MenuItem[]>();
    readonly closed = output<void>();
    protected readonly styles = styles;
    private readonly menu = viewChild<ElementRef<HTMLDivElement>>("menu");

    constructor() {
        const injector = inject(Injector);
        const away = (event: PointerEvent) => {
            if (!this.menu()?.nativeElement.contains(event.target as Node))
                this.closed.emit();
        };
        effect((onCleanup) => {
            if (!this.at()) return;
            document.addEventListener("pointerdown", away);
            onCleanup(() => document.removeEventListener("pointerdown", away));
            untracked(() =>
                afterNextRender(
                    () =>
                        this.menu()
                            ?.nativeElement.querySelector<HTMLElement>(
                                "[role=menuitem]:not(:disabled)",
                            )
                            ?.focus(),
                    { injector },
                ),
            );
        });
        inject(DestroyRef).onDestroy(() =>
            document.removeEventListener("pointerdown", away),
        );
    }

    /** an item's commands for the task, and whether the model would run them */
    protected entriesOf(at: MenuAt) {
        return this.items().map((item) => {
            const commands = item.commands(at.taskId);
            return {
                label: item.label,
                commands,
                can: this.model().can("batch", { commands }),
            };
        });
    }

    private close(): void {
        const from = this.at()?.from;
        this.closed.emit();
        from?.focus();
    }

    protected run(commands: { command: string; payload: unknown }[]): void {
        this.model().run("batch", { commands });
        this.close();
    }

    protected onKeydown(event: KeyboardEvent): void {
        const all = [
            ...(this.menu()?.nativeElement.querySelectorAll<HTMLElement>(
                "[role=menuitem]:not(:disabled)",
            ) ?? []),
        ];
        const i = all.indexOf(document.activeElement as HTMLElement);
        if (event.key === "Escape") this.close();
        else if (event.key === "ArrowDown") all[(i + 1) % all.length]?.focus();
        else if (event.key === "ArrowUp")
            all[(i - 1 + all.length) % all.length]?.focus();
        else return;
        event.preventDefault();
    }
}
