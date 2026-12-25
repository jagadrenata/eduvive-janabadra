import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_PAYMENT_PROOF_BYTES, validatePaymentProof } from "./payment-proof.ts";

test("validasi bukti pembayaran QRIS", () => {
  assert.match(validatePaymentProof({ size: 0, type: "image/png" }) ?? "", /Pilih file/);
  assert.match(validatePaymentProof({ size: MAX_PAYMENT_PROOF_BYTES + 1, type: "image/png" }) ?? "", /maksimal 5 MB/);
  assert.match(validatePaymentProof({ size: 1024, type: "application/pdf" }) ?? "", /PNG, JPG, atau WebP/);
  assert.equal(validatePaymentProof({ size: 1024, type: "image/png" }), null);
  assert.equal(validatePaymentProof({ size: MAX_PAYMENT_PROOF_BYTES, type: "image/webp" }), null);
});
