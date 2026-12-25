import { test, expect } from "@playwright/test";

test.describe("Halaman publik dan PWA", () => {
  test("landing punya langkah 7, pratinjau, paket, FAQ, JSON-LD, dan CTA sticky mobile", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Tujuh langkah di Dashboard, sekitar 30 menit.")).toBeVisible();
    await expect(page.locator("#pratinjau")).toBeVisible();
    await expect(page.locator("#paket")).toBeVisible();
    await expect(page.locator("#paket").getByRole("heading", { name: "Free", exact: true })).toBeVisible();
    await expect(page.locator("#paket").getByRole("heading", { name: "Junior", exact: true })).toBeVisible();
    await expect(page.locator("#paket").getByRole("heading", { name: "Senior", exact: true })).toBeVisible();
    await expect(page.locator("#faq")).toBeVisible();
    await expect(page.locator("#faq").getByText("Apakah EV Coin termasuk judi atau taruhan?", { exact: true })).toBeVisible();

    const sticky = page.locator("div.fixed.inset-x-0.bottom-0");
    await expect(sticky).toBeVisible();
    await expect(sticky.getByRole("link")).toBeVisible();

    const ld = await page.locator('script[type="application/ld+json"]').textContent();
    expect(ld).toBeTruthy();
    const parsed = JSON.parse(ld ?? "{}");
    expect(parsed["@graph"]?.some((node) => node["@type"] === "WebApplication")).toBe(true);
    expect(parsed["@graph"]?.some((node) => node["@type"] === "FAQPage")).toBe(true);
  });

  test("manifest memakai ikon PNG dan theme_color mengikuti cookie tema", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.ok()).toBeTruthy();
    const manifest = await res.json();
    expect(manifest.icons.some((icon) => icon.src === "/icons/icon-192.png" && icon.sizes === "192x192")).toBe(true);
    expect(manifest.icons.some((icon) => icon.src === "/icons/icon-512.png" && icon.sizes === "512x512")).toBe(true);
    expect(manifest.icons.some((icon) => icon.purpose === "maskable" && icon.type === "image/png")).toBe(true);
    expect(manifest.theme_color).toBe("#dc2626");

    const green = await request.get("/manifest.webmanifest", { headers: { cookie: "ev_theme=hijau" } });
    expect(green.ok()).toBeTruthy();
    expect((await green.json()).theme_color).toBe("#15803d");

    for (const icon of ["/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png", "/apple-touch-icon.png", "/og-image.png"]) {
      const iconRes = await request.get(icon);
      expect(iconRes.status(), icon).toBe(200);
      expect(iconRes.headers()["content-type"], icon).toContain("image/png");
    }
  });

  test("robots.txt dan sitemap.xml tersedia untuk crawler", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.ok()).toBeTruthy();
    const robotsText = await robots.text();
    expect(robotsText).toContain("Sitemap:");
    expect(robotsText).toContain("Disallow: /dashboard");

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.ok()).toBeTruthy();
    expect(await sitemap.text()).toContain("/register");
  });

  test("halaman offline tetap bisa dibuka", async ({ page }) => {
    await page.goto("/offline");
    await expect(page.getByRole("heading", { name: "Kamu sedang offline" })).toBeVisible();
  });
});
