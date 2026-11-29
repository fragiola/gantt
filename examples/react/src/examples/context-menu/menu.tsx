import type { GanttModel } from "@fragiola/gantt-react";
import { useEffect, useRef } from "react";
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
export function ContextMenu(props: {
    model: GanttModel<Types>;
    at: MenuAt | null;
    items: readonly MenuItem[];
    onClose: () => void;
}) {
    const { model, at, items, onClose } = props;
    const menu = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!at) return;
        menu.current
            ?.querySelector<HTMLElement>("[role=menuitem]:not(:disabled)")
            ?.focus();
        const away = (event: PointerEvent) => {
            if (!menu.current?.contains(event.target as Node)) onClose();
        };
        document.addEventListener("pointerdown", away);
        return () => document.removeEventListener("pointerdown", away);
    }, [at, onClose]);
    if (!at) return null;
    const close = () => {
        onClose();
        at.from?.focus();
    };
    return (
        <div
            ref={menu}
            role="menu"
            aria-label="Task actions"
            className={styles.menu}
            style={{ insetInlineStart: at.x, insetBlockStart: at.y }}
            onKeyDown={(event) => {
                const all = [
                    ...(menu.current?.querySelectorAll<HTMLElement>(
                        "[role=menuitem]:not(:disabled)",
                    ) ?? []),
                ];
                const i = all.indexOf(document.activeElement as HTMLElement);
                if (event.key === "Escape") close();
                else if (event.key === "ArrowDown")
                    all[(i + 1) % all.length]?.focus();
                else if (event.key === "ArrowUp")
                    all[(i - 1 + all.length) % all.length]?.focus();
                else return;
                event.preventDefault();
            }}
        >
            {items.map((item) => {
                const commands = item.commands(at.taskId);
                const can = model.can("batch", { commands });
                return (
                    <button
                        key={item.label}
                        type="button"
                        role="menuitem"
                        tabIndex={-1}
                        disabled={!can}
                        className={styles.menuItem}
                        onClick={() => {
                            model.run("batch", { commands });
                            close();
                        }}
                    >
                        {item.label}
                    </button>
                );
            })}
        </div>
    );
}
