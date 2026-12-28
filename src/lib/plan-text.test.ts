import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PLAN_TEXT_EXAMPLE_COMBINED,
  PLAN_TEXT_EXAMPLE_SEPARATE,
  parsePlanText,
  serializePlanText,
} from "./plan-text.ts";

test("format gabungan ringkas: target dan taktik dalam satu input", () => {
  const parsed = parsePlanText(PLAN_TEXT_EXAMPLE_COMBINED);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.goals.length, 1);
  assert.equal(parsed.tactics.length, 3);

  const goal = parsed.goals[0];
  assert.equal(goal.code, "T1");
  assert.equal(goal.title, "Menaikkan berat badan 6 kg");
  assert.equal(goal.visionCode, "12W.01");
  assert.equal(goal.metric_start, 60);
  assert.equal(goal.metric_target, 66);
  assert.equal(goal.metric_unit, "kg");
  assert.equal(goal.why_important, "Badan lebih bugar");
  assert.equal(goal.what_changes, "Lebih percaya diri");

  const [first, second, third] = parsed.tactics;
  assert.equal(first.goalCode, "T1");
  assert.equal(first.code, "T1.1");
  assert.equal(first.schedule_type, "daily");
  assert.equal(first.evidence_type, "count");
  assert.equal(first.count_target, 5);
  assert.equal(first.completion_method, "boolean");

  assert.equal(second.code, "T1.2");
  assert.equal(second.schedule_type, "weekdays");
  assert.deepEqual(second.weekdays, [1, 4, 6]);
  assert.equal(second.period_start_week, 1);
  assert.equal(second.period_end_week, 8);
  assert.equal(second.evidence_type, "note");
  assert.equal(second.completion_method, "subtask");
  assert.deepEqual(second.subtasks, ["Sarapan", "Makan siang", "Makan malam"]);

  assert.equal(third.code, "T1.3");
  assert.equal(third.schedule_type, "weekdays");
  assert.deepEqual(third.weekdays, [2, 5]);
  assert.equal(third.period_start_week, 2);
  assert.equal(third.period_end_week, 6);
  assert.equal(third.start_time, "06:30");
  assert.equal(third.completion_method, "photo_evidence");
  assert.equal(third.evidence_question, "Rute lari mana yang ditempuh?");
});

test("format terpisah: bagian # TARGET lalu # TAKTIK", () => {
  const parsed = parsePlanText(PLAN_TEXT_EXAMPLE_SEPARATE);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.goals.length, 2);
  assert.equal(parsed.tactics.length, 4);
  assert.equal(parsed.goals[1].metric_start, 6);
  assert.equal(parsed.goals[1].metric_target, 7.5);
  assert.equal(parsed.goals[1].metric_unit, "jam");
  assert.equal(parsed.tactics[1].schedule_type, "due_week");
  assert.equal(parsed.tactics[1].due_week, 2);
  assert.equal(parsed.tactics[1].period_start_week, null);
  assert.equal(parsed.tactics[1].period_end_week, null);
  assert.equal(parsed.tactics[1].completion_method, "approval");
  assert.equal(parsed.tactics[0].period_start_week, 1);
  assert.equal(parsed.tactics[0].period_end_week, 6);
  assert.equal(parsed.tactics[3].period_start_week, 2);
  assert.equal(parsed.tactics[3].period_end_week, 12);
  assert.equal(parsed.tactics[0].start_time, "07:00");
  assert.equal(parsed.tactics[0].completion_method, "status");
  assert.equal(parsed.tactics[3].evidence_question, "Olahraga apa yang dilakukan?");
});

test("validasi format salah memberi pesan baris yang jelas", () => {
  const missingGoal = parsePlanText("T1.1 = Langkah tanpa target | jadwal: harian");
  assert.equal(missingGoal.ok, false);
  if (!missingGoal.ok) assert.match(missingGoal.error, /T1/);

  const unknownMethod = parsePlanText("T1 = Target\nT1.1 = Taktik | metode: ajaib");
  assert.equal(unknownMethod.ok, false);
  if (!unknownMethod.ok) assert.match(unknownMethod.error, /metode tidak dikenal/);

  const missingSubtask = parsePlanText("T1 = Target\nT1.1 = Taktik | metode: subtask");
  assert.equal(missingSubtask.ok, false);
  if (!missingSubtask.ok) assert.match(missingSubtask.error, /butuh field subtask/);

  const unknownField = parsePlanText("T1 = Target | warna: merah");
  assert.equal(unknownField.ok, false);
  if (!unknownField.ok) assert.match(unknownField.error, /tidak dikenal untuk target/);

  const badWeekday = parsePlanText("T1 = Target\nT1.1 = Taktik | jadwal: mingguan besok");
  assert.equal(badWeekday.ok, false);
  if (!badWeekday.ok) assert.match(badWeekday.error, /Hari/);

  const noEquals = parsePlanText("T1 Target tanpa sama dengan");
  assert.equal(noEquals.ok, false);
  if (!noEquals.ok) assert.match(noEquals.error, /Baris 1/);

  const reversedPeriod = parsePlanText("T1 = Target\nT1.1 = Taktik | periode: 5-2");
  assert.equal(reversedPeriod.ok, false);
  if (!reversedPeriod.ok) assert.match(reversedPeriod.error, /minggu awal periode/);

  const outOfRange = parsePlanText("T1 = Target\nT1.1 = Taktik | periode: 0-4");
  assert.equal(outOfRange.ok, false);
  if (!outOfRange.ok) assert.match(outOfRange.error, /minggu 1–12/);

  const missingEnd = parsePlanText("T1 = Target\nT1.1 = Taktik | mulai: 3-5");
  assert.equal(missingEnd.ok, false);
  if (!missingEnd.ok) assert.match(missingEnd.error, /mulai/);

  const mixedPeriod = parsePlanText("T1 = Target\nT1.1 = Taktik | periode: 2-4 | mulai: 1");
  assert.equal(mixedPeriod.ok, false);
  if (!mixedPeriod.ok) assert.match(mixedPeriod.error, /jangan digabung/);

  const dueWithPeriod = parsePlanText("T1 = Target\nT1.1 = Taktik | jadwal: tenggat 3 | periode: 1-2");
  assert.equal(dueWithPeriod.ok, false);
  if (!dueWithPeriod.ok) assert.match(dueWithPeriod.error, /bukan tenggat/);

  const splitPeriod = parsePlanText("T1 = Target\nT1.1 = Taktik | mulai: 2 | selesai: 6");
  assert.equal(splitPeriod.ok, true);
  if (splitPeriod.ok) {
    assert.equal(splitPeriod.tactics[0].period_start_week, 2);
    assert.equal(splitPeriod.tactics[0].period_end_week, 6);
  }

  const badTime = parsePlanText("T1 = Target\nT1.1 = Taktik | waktu: 25:00");
  assert.equal(badTime.ok, false);
  if (!badTime.ok) assert.match(badTime.error, /format HH:MM/);

  const looseTime = parsePlanText("T1 = Target\nT1.1 = Taktik | jam: 7.30");
  assert.equal(looseTime.ok, true);
  if (looseTime.ok) assert.equal(looseTime.tactics[0].start_time, "07:30");
});

test("metode Indonesia diterima dan aturan field khusus metode ditegakkan", () => {
  const parsed = parsePlanText(
    "T1 = Target\nT1.1 = A | metode: lampiran\nT1.2 = B | metode: foto | pertanyaan: Apa buktinya?\nT1.3 = C | metode: persetujuan | verifikator: Budi",
  );
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.tactics[0].completion_method, "attachment");
  assert.equal(parsed.tactics[1].completion_method, "photo_evidence");
  assert.equal(parsed.tactics[2].completion_method, "approval");
  assert.equal(parsed.tactics[2].approver, "Budi");

  const wrongQuestion = parsePlanText("T1 = Target\nT1.1 = Taktik | metode: boolean | pertanyaan: Apa?");
  assert.equal(wrongQuestion.ok, false);
  if (!wrongQuestion.ok) assert.match(wrongQuestion.error, /pertanyaan hanya untuk metode photo_evidence/);

  const wrongApprover = parsePlanText("T1 = Target\nT1.1 = Taktik | verifikator: Budi");
  assert.equal(wrongApprover.ok, false);
  if (!wrongApprover.ok) assert.match(wrongApprover.error, /verifikator hanya untuk metode approval/);
});

test("serialize lalu parse ulang mempertahankan target, taktik, metode, dan subtask", () => {
  const text = serializePlanText({
    visions: [{ id: "v1", area: "12W.01" }],
    goals: [
      {
        id: "g1",
        vision_id: "v1",
        title: "Menyelesaikan proposal klien",
        why_important: "Target utama",
        what_changes: "Klien paham rencana",
        metric_start: 0,
        metric_target: 100,
        metric_unit: "%",
      },
    ],
    tactics: [
      {
        id: "t1",
        goal_id: "g1",
        title: "Makan 5 porsi",
        schedule_type: "daily",
        weekdays: null,
        due_week: null,
        evidence_type: "count",
        count_target: 5,
      },
      {
        id: "t2",
        goal_id: "g1",
        title: "Catat menu",
        schedule_type: "weekdays",
        weekdays: [6, 1, 4],
        due_week: null,
        period_start_week: 2,
        period_end_week: 8,
        start_time: "07:30",
        evidence_type: "note",
        count_target: null,
        completion_method: "subtask",
        subtasks: [{ title: "Sarapan" }, { title: "Makan siang" }],
      },
      {
        id: "t3",
        goal_id: "g1",
        title: "Lari pagi",
        schedule_type: "weekdays",
        weekdays: [2],
        due_week: null,
        evidence_type: "check",
        count_target: null,
        completion_method: "photo_evidence",
        evidence_question: "Rute mana?",
      },
      {
        id: "t4",
        goal_id: "g1",
        title: "Minta persetujuan",
        schedule_type: "due_week",
        weekdays: null,
        due_week: 4,
        evidence_type: "check",
        count_target: null,
        completion_method: "approval",
        approver_id: "p1",
      },
    ],
    partnerNames: { p1: "Budi" },
  });

  const parsed = parsePlanText(text);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.goals.length, 1);
  assert.equal(parsed.goals[0].title, "Menyelesaikan proposal klien");
  assert.equal(parsed.goals[0].visionCode, "12W.01");
  assert.equal(parsed.goals[0].metric_start, 0);
  assert.equal(parsed.goals[0].metric_target, 100);
  assert.equal(parsed.goals[0].metric_unit, "%");

  assert.equal(parsed.tactics.length, 4);
  assert.equal(parsed.tactics[0].completion_method, "boolean");
  assert.equal(parsed.tactics[0].count_target, 5);
  assert.equal(parsed.tactics[1].completion_method, "subtask");
  assert.deepEqual(parsed.tactics[1].weekdays, [1, 4, 6]);
  assert.equal(parsed.tactics[1].period_start_week, 2);
  assert.equal(parsed.tactics[1].period_end_week, 8);
  assert.equal(parsed.tactics[1].start_time, "07:30");
  assert.deepEqual(parsed.tactics[1].subtasks, ["Sarapan", "Makan siang"]);
  assert.equal(parsed.tactics[2].completion_method, "photo_evidence");
  assert.equal(parsed.tactics[2].evidence_question, "Rute mana?");
  assert.equal(parsed.tactics[3].completion_method, "approval");
  assert.equal(parsed.tactics[3].due_week, 4);
  assert.equal(parsed.tactics[3].approver, "Budi");
});
