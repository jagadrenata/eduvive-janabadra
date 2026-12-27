import assert from "node:assert/strict";
import { test } from "node:test";
import {
  activityDescription,
  COMPLETION_COIN_NOTE,
  COMPLETION_COMPLEXITY_WARNING,
  COMPLETION_DECISION_TABLE,
  completionMethodLabel,
  completionMethodShort,
  fileSizeLabel,
  parseCompletionMethod,
  parseSubtaskLines,
  subtaskProgress,
  subtaskTitlesToText,
  usesManualEvidence,
  validateSubtaskTitles,
  workflowStatusLabel,
} from "./completion.ts";

test("tabel keputusan memuat tujuh metode dengan kolom yang diminta", () => {
  assert.equal(COMPLETION_DECISION_TABLE.length, 7);
  for (const row of COMPLETION_DECISION_TABLE) {
    assert.ok(row.method.length > 0);
    assert.ok(row.measures.length > 0);
    assert.ok(row.purpose.length > 0);
  }
  assert.match(COMPLETION_COMPLEXITY_WARNING, /lebih sulit dituntaskan/i);
  assert.match(COMPLETION_COIN_NOTE, /1 taktik/i);
  assert.match(COMPLETION_COIN_NOTE, /tidak menambah base coin/i);
});

test("alias metode penyelesaian Indonesia dan Inggris dikenali", () => {
  assert.equal(parseCompletionMethod("Centang"), "boolean");
  assert.equal(parseCompletionMethod("alur kerja"), "status");
  assert.equal(parseCompletionMethod("checklist"), "subtask");
  assert.equal(parseCompletionMethod("lampiran"), "attachment");
  assert.equal(parseCompletionMethod("jejak audit"), "activity_log");
  assert.equal(parseCompletionMethod("foto bukti"), "photo_evidence");
  assert.equal(parseCompletionMethod("persetujuan"), "approval");
  assert.equal(parseCompletionMethod("tidak ada"), null);
});

test("hanya boolean dan activity log yang memakai centang/hitungan/catatan manual", () => {
  assert.equal(usesManualEvidence("boolean"), true);
  assert.equal(usesManualEvidence("activity_log"), true);
  assert.equal(usesManualEvidence("status"), false);
  assert.equal(usesManualEvidence("subtask"), false);
  assert.equal(usesManualEvidence("attachment"), false);
  assert.equal(usesManualEvidence("photo_evidence"), false);
  assert.equal(usesManualEvidence("approval"), false);
});

test("progres subtask 3 dari 5 = 60% dan baru selesai di 100%", () => {
  const items = [{ done: true }, { done: true }, { done: true }, { done: false }, { done: false }];
  assert.deepEqual(subtaskProgress(items), { total: 5, completed: 3, percent: 60, complete: false });
  assert.deepEqual(subtaskProgress([{ done: true }, { done: true }]), { total: 2, completed: 2, percent: 100, complete: true });
  assert.deepEqual(subtaskProgress([]), { total: 0, completed: 0, percent: 0, complete: false });
});

test("parsing subtask dari baris baru atau titik koma", () => {
  assert.deepEqual(parseSubtaskLines("Langkah satu\nLangkah dua; Langkah tiga\n\n"), [
    "Langkah satu",
    "Langkah dua",
    "Langkah tiga",
  ]);
  assert.deepEqual(parseSubtaskLines(""), []);
  assert.equal(validateSubtaskTitles(Array.from({ length: 31 }, (_, i) => `Sub ${i}`)), "Maksimal 30 subtask per taktik.");
  assert.equal(validateSubtaskTitles(["a".repeat(201)]), "Judul subtask maksimal 200 karakter.");
  assert.equal(validateSubtaskTitles(["a", "b"]), null);
  assert.equal(subtaskTitlesToText(["a", "b"]), "a\nb");
});

test("label metode, status, ukuran file, dan deskripsi aktivitas", () => {
  assert.equal(completionMethodLabel("approval"), "Persetujuan / verifikasi");
  assert.equal(completionMethodShort("photo_evidence"), "Foto bukti");
  assert.equal(completionMethodLabel("aneh"), "Boolean (centang)");
  assert.equal(workflowStatusLabel("IN_PROGRESS"), "Dikerjakan");
  assert.equal(workflowStatusLabel(null), "Belum mulai");
  assert.equal(fileSizeLabel(512), "512 B");
  assert.equal(fileSizeLabel(2048), "2 KB");
  assert.equal(fileSizeLabel(2 * 1024 * 1024), "2.0 MB");
  assert.equal(
    activityDescription({ kind: "status_changed", from_value: "TODO", to_value: "DONE", actor_label: "Andi" }),
    "Andi mengubah status: Belum mulai → Selesai",
  );
  assert.equal(
    activityDescription({ kind: "approval_submitted", from_value: null, to_value: null, actor_label: "Kamu" }),
    "Kamu mengajukan persetujuan",
  );
});
