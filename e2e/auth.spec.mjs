import { test, expect } from "@playwright/test";

const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;
const hasAuth = Boolean(email && password);

async function login(page) {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
}

async function firstChecklistBox(page) {
  await page.goto("/hari-ini");
  await expect(page.locator("#konten")).toBeVisible();
  return page.getByRole("checkbox").first();
}

test.describe("Alur kritis terautentikasi", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!hasAuth, "Butuh E2E_EMAIL dan E2E_PASSWORD untuk tes alur terautentikasi.");
    await login(page);
  });

  test("onboarding 7 langkah tampil untuk akun yang belum aktif", async ({ page }) => {
    await page.goto("/dashboard?langkah=visi");
    await expect(page.locator("#konten")).toBeVisible();
    const wizard = page.getByText("Tulis visi", { exact: false }).first();
    const dashboard = page.getByText(/Minggu \d+ dari 12|Minggu ke-13/).first();
    await expect(wizard.or(dashboard)).toBeVisible();
    // Bila akun uji masih onboarding, pastikan langkah pertama dan navigasi langkahnya tampil.
    if (await wizard.count()) {
      await expect(page.getByText(/Visi 12 minggu|Kepemilikan|Target/i).first()).toBeVisible();
    }
  });

  test("centang taktik di Hari ini mengubah status dan bisa dikembalikan", async ({ page }) => {
    const box = await firstChecklistBox(page);
    if (!(await box.count())) test.skip(true, "Akun uji tidak punya taktik terjadwal hari ini.");
    const before = await box.getAttribute("aria-checked");
    await box.click();
    await expect(box).toHaveAttribute("aria-checked", before === "true" ? "false" : "true");
    // Kembalikan supaya akun uji tidak terpakai untuk tes berikutnya.
    await page.waitForTimeout(800);
    await box.click();
    await expect(box).toHaveAttribute("aria-checked", before ?? "false");
  });

  test("mode offline mengantrekan perubahan lalu sinkron saat online", async ({ page, context }) => {
    const box = await firstChecklistBox(page);
    if (!(await box.count())) test.skip(true, "Akun uji tidak punya taktik terjadwal hari ini.");
    const before = await box.getAttribute("aria-checked");
    await context.setOffline(true);
    await page.waitForTimeout(500);
    await box.click();
    await expect(page.getByText(/offline|menunggu sinkron/i).first()).toBeVisible();
    await context.setOffline(false);
    await page.waitForTimeout(1200);
    // Sinkronisasi otomatis berjalan saat event online; antrean halaman ini harus bersih.
    await expect(page.getByText("Belum tersinkron")).toHaveCount(0, { timeout: 25_000 });
    if ((await box.getAttribute("aria-checked")) !== before) {
      await box.click();
      await page.waitForTimeout(800);
    }
  });

  test("menyimpan refleksi mingguan PPM", async ({ page }) => {
    await page.goto("/skor");
    const intentions = page.locator("#intentions");
    await expect(intentions).toBeVisible();
    await intentions.fill(`Uji E2E niat mingguan ${new Date().toISOString()}`);
    await page.locator("#successful_techniques").fill("Menyelesaikan satu blok belajar tanpa ponsel.");
    await page.locator("#encouragement").fill("Konsisten lebih penting daripada sempurna.");
    await page.getByRole("button", { name: /Simpan refleksi/i }).click();
    await expect(page.getByText(/Refleksi tersimpan/i).first()).toBeVisible({ timeout: 20_000 });
  });

  test("laporan akhir siklus dan aksi lanjut siklus tersedia di /siklus", async ({ page }) => {
    await page.goto("/siklus");
    await expect(page.getByRole("heading", { name: "Laporan akhir siklus" })).toBeVisible();
    await expect(page.locator("#konten")).toBeVisible();
  });

  test("partner & PPM termuat tanpa error", async ({ page }) => {
    await page.goto("/partner");
    await expect(page.getByRole("heading", { name: "Partner & PPM" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: /gagal dimuat|belum disiapkan/i })).toHaveCount(0);
  });

  test("kartu pasang aplikasi & status offline tampil di Profil", async ({ page }) => {
    await page.goto("/profil");
    await expect(page.getByRole("heading", { name: "Pasang aplikasi & status offline" })).toBeVisible();
    await expect(page.getByText(/Online —|Offline —/)).toBeVisible();
    const button = page.getByRole("button", { name: /Pasang aplikasi|Lihat cara memasang aplikasi/ });
    await button.click();
    await expect(page.getByText(/Tambah ke Layar Utama|Pasang aplikasi|Tambahkan ke layar utama|sudah terpasang/i).first()).toBeVisible();
  });

  test("LCP dashboard dan hari-ini terukur di viewport 360px", async ({ page }) => {
    for (const path of ["/dashboard", "/hari-ini"]) {
      await page.addInitScript(() => {
        window.__lcpMs = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) window.__lcpMs = entry.startTime;
        }).observe({ type: "largest-contentful-paint", buffered: true });
      });
      await page.goto(path);
      await expect(page.locator("#konten")).toBeVisible();
      await page.waitForTimeout(600);
      const lcp = await page.evaluate(() => window.__lcpMs ?? 0);
      console.log(`[LCP] ${path} @360px = ${Math.round(lcp)}ms`);
      expect(lcp).toBeGreaterThan(0);
      expect(lcp).toBeLessThan(8000);
    }
  });
});
