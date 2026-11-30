---
"@fragiola/gantt-react": patch
---

A part reads its slice again only when a change can affect it: a drag frame reads the dragged
bar, its links and the preview, and a scroll step the collections and the rows entering.
