import { Component, computed, input } from "@angular/core";
import { injectGanttValue } from "@fragiola/gantt-angular";
import * as styles from "./styles";

// A link drawn twice: a wide transparent stroke to hit, the visible line over it. It fills the
// link's group (`<svg:g [ganttLink]="linkId" [linkPaths]="linkId">`, the link's data-* and its hit
// testing on the group), its path's `d` on both.
@Component({
    selector: "g[linkPaths]",
    template: `
        <svg:path [attr.d]="d()" [class]="styles.hit" />
        <svg:path [attr.d]="d()" [class]="styles.link" marker-end="url(#link-delete-arrow)" />
    `,
})
export class LinkPaths {
    readonly linkPaths = input.required<string>();
    protected readonly styles = styles;
    private readonly path = injectGanttValue((model) =>
        model.get("link-path-by", { linkId: this.linkPaths() }),
    );
    protected readonly d = computed(() =>
        (this.path()?.points ?? [])
            .map((p, i) => `${i ? "L" : "M"}${p.inline} ${p.block}`)
            .join(""),
    );
}
