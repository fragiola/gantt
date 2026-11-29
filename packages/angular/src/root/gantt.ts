// `GANTT`: the main entry's directives, for a component's `imports` (`imports: [GANTT]`). The
// features' directives are in their entries (`@fragiola/gantt-angular/drag`:
// `GanttResizeHandleDirective`, …).
import { GanttBarDirective } from "../bar/bar.directive";
import { GanttProgressDirective } from "../bar/progress.directive";
import {
    GanttLinkDirective,
    GanttLinksDirective,
    GanttLinksItemDirective,
} from "../links/links.directive";
import {
    GanttCellDirective,
    GanttTimelineCellDirective,
} from "../rows/cell.directive";
import { GanttRowDirective } from "../rows/row.directive";
import {
    GanttRowsDirective,
    GanttRowsItemDirective,
} from "../rows/rows.directive";
import { GanttToggleDirective } from "../rows/toggle.directive";
import {
    GanttScaleCellDirective,
    GanttScaleDirective,
    GanttScaleItemDirective,
    GanttScaleRowDirective,
    GanttScaleRowItemDirective,
} from "../scale/scale.directive";
import { GanttRootDirective } from "./root.directive";

export const GANTT = [
    GanttRootDirective,
    GanttScaleDirective,
    GanttScaleItemDirective,
    GanttScaleRowDirective,
    GanttScaleRowItemDirective,
    GanttScaleCellDirective,
    GanttRowsDirective,
    GanttRowsItemDirective,
    GanttRowDirective,
    GanttCellDirective,
    GanttToggleDirective,
    GanttTimelineCellDirective,
    GanttBarDirective,
    GanttProgressDirective,
    GanttLinksDirective,
    GanttLinksItemDirective,
    GanttLinkDirective,
] as const;
