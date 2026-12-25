import { test, expect } from "@playwright/test";

test.describe("Webhook Midtrans", () => {
  test("payload bukan JSON ditolak 400", async ({ request }) => {
    const res = await request.post("/api/midtrans/webhook", {
      headers: { "content-type": "application/json" },
      data: "bukan-json",
    });
    expect(res.status()).toBe(400);
    expect(await res.json()).toMatchObject({ ok: false });
  });

  test("signature tidak valid ditolak 401", async ({ request }) => {
    const res = await request.post("/api/midtrans/webhook", {
      data: {
        order_id: "EDU-E2E-000",
        status_code: "200",
        gross_amount: "90000.00",
        signature_key: "invalid-signature",
        transaction_status: "settlement",
      },
    });
    expect(res.status()).toBe(401);
  });
});
