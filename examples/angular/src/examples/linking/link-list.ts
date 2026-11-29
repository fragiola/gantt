import {
    Component,
    Injector,
    inject,
    input,
    type OnInit,
    runInInjectionContext,
    type Signal,
} from "@angular/core";
import type { GanttFeatures, GanttModel } from "@fragiola/gantt-angular";
import type { Types } from "../_kit/data";
import { nameOf } from "../_kit/format";
import { injectModelValue } from "../_kit/model";

// The links, in words. It fills the status line it sits on: `<p [linkList]="model" role="status">`.
@Component({
    selector: "[linkList]",
    template: `{{ "Links: " + text() }}`,
})
export class LinkList implements OnInit {
    readonly linkList = input.required<GanttModel<Types, GanttFeatures>>();
    private readonly injector = inject(Injector);
    protected text!: Signal<string>;

    // the model is an input: read once it is set
    ngOnInit(): void {
        this.text = runInInjectionContext(this.injector, () =>
            injectModelValue(this.linkList(), (m) =>
                m.state.links
                    .map(
                        (one) =>
                            `${nameOf(m.get("task-by", { id: one.fromTaskId }))} → ${nameOf(m.get("task-by", { id: one.toTaskId }))}`,
                    )
                    .join(", "),
            ),
        );
    }
}
