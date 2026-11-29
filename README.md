# Gantt

Headless, accessible Gantt chart for the web, part of the [Fragiola](https://fragiola.com) ecosystem.
A framework-free core (`@fragiola/gantt`) holds tasks, dependencies and the time scale behind the
Fragiola model API, and thin adapters (`@fragiola/gantt-react`, `-vue`, `-angular`) render it as
composable, unstyled primitives: a task tree, a timeline with bars, milestones and dependency links,
moving and resizing tasks by pointer and keyboard. Small and fast first: zero runtime
dependencies, opt-in features, virtualised rows and time axis.
