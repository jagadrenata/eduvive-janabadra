import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const pages = ["/", "/login", "/register", "/offline"];

for (const colorScheme of ["light", "dark"]) {
  test.describe(`axe ${colorScheme} 360px`, () => {
    test.use({ colorScheme });
    for (const path of pages) {
      test(`${path} tidak punya pelanggaran serius/kritis`, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator("body")).toBeVisible();
        const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(
          serious.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(" ")) })),
        ).toEqual([]);
      });
    }
  });
}
