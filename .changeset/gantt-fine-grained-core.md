---
"@fragiola/gantt": minor
---

The engine re-measures the list's width on its own (a resizer, a display mode), one measure a
frame. Its `"change"` events say what they touched (`view`: the window, the layout, the focus, a
preview, and the tasks a focus or a preview touches), and `affects` and `createViewLog` let an
adapter read a part's slice again only when a change can affect it.
