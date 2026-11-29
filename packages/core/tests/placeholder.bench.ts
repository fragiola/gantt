// A placeholder until the hot paths' benches land (Issues #2 to #5), so `pnpm bench` runs.
import { expect, test } from "vitest";
import { median } from "./bench/median";

test("placeholder: a loop of 100 additions", () => {
    const ms = median(() => {
        let sum = 0;
        for (let i = 0; i < 100; i++) sum += i;
        return sum;
    });
    expect(ms).toBeLessThan(1);
});
