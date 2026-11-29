import { expect, test } from "@playwright/test";
import {
    collectErrors,
    EXAMPLES,
    openExample,
    reset,
    THEMES,
    treegrid,
} from "./helpers";

// Every example mounts and logs no error, in every theme (there are five), and comes back after
// the site's Reset; a new example folder is covered without touching this file.

for (const example of EXAMPLES) {
    for (const theme of THEMES) {
        test(`${example.slug} renders in ${theme.name}`, async ({ page }) => {
            const errors = collectErrors(page);
            const stage = await openExample(page, example.slug, {
                theme: theme.name,
            });
            // a chart: its named treegrid, with rows
            const grid = treegrid(stage);
            await expect(grid).toBeVisible();
            await expect(grid).toHaveAccessibleName(/.+/);
            await expect(
                stage.locator('[data-gantt-part="row"]').first(),
            ).toBeVisible();
            // the site's Reset reloads the frame: the example must come back
            await reset(page);
            expect(errors).toEqual([]);
        });
    }
}
