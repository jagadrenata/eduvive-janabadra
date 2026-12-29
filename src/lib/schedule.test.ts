// Jalankan: npm test  (Node 23+ menjalankan TypeScript langsung)
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cycleWeek,
  daysLeftInWeek,
  averageWeeklyLoad,
  daysUntilReflection,
  editableDates,
  isValidPeriodWeeks,
  isValidStartDate,
  isoWeekday,
  itemsForDate,
  nextWeekStart,
  pendingReviewWeek,
  periodDateRange,
  progressEditableDates,
  remainingScheduledOccurrences,
  recommendedStartDate,
  scoreStatus,
  shouldShowReviewReminder,
  startDateRange,
  tacticPeriodWeeks,
  tacticScheduledOccurrences,
  weekRange,
  weekScore,
  type LogEntry,
  type TacticRule,
} from "./schedule.ts";

const START = "2027-01-04"; // Senin
const rule = (id: string, extra: Partial<TacticRule>): TacticRule => ({
  id,
  schedule_type: "daily",
  weekdays: null,
  due_week: null,
  evidence_type: "check",
  count_target: null,
  active_from: null,
  active_until: null,
  ...extra,
});
const done = (tactic_id: string, log_date: string): LogEntry => ({ tactic_id, log_date, done: true, count: 0 });

test("tanggal dan minggu siklus tidak terikat hari Senin", () => {
  assert.equal(isoWeekday(START), 1);
  assert.equal(cycleWeek(START, "2027-01-10"), 1);
  assert.equal(cycleWeek(START, "2027-01-11"), 2);
  assert.deepEqual(weekRange(START, 12), { start: "2027-03-22", end: "2027-03-28", dates: weekRange(START, 12).dates });

  // Siklus boleh dimulai hari Jumat: minggu tetap bergeser 7 hari.
  const friday = "2027-01-08";
  assert.equal(isoWeekday(friday), 5);
  assert.equal(cycleWeek(friday, "2027-01-14"), 1);
  assert.equal(cycleWeek(friday, "2027-01-15"), 2);
  assert.deepEqual(weekRange(friday, 1), { start: "2027-01-08", end: "2027-01-14", dates: weekRange(friday, 1).dates });
  assert.equal(daysLeftInWeek(friday, "2027-01-08"), 6);
  assert.equal(daysLeftInWeek(friday, "2027-01-14"), 0);
  assert.equal(nextWeekStart(friday, "2027-01-10"), "2027-01-15");
});

test("hari mulai minggu pertama dalam batas 1 minggu dan saran hari libur", () => {
  assert.deepEqual(startDateRange("2027-01-05"), { min: "2027-01-05", max: "2027-01-12" });
  assert.equal(isValidStartDate("2027-01-05", "2027-01-05"), true);
  assert.equal(isValidStartDate("2027-01-12", "2027-01-05"), true);
  assert.equal(isValidStartDate("2027-01-13", "2027-01-05"), false);
  assert.equal(isValidStartDate("2027-01-04", "2027-01-05"), false);
  assert.equal(isValidStartDate("bukan-tanggal", "2027-01-05"), false);
  assert.equal(recommendedStartDate("2027-01-04"), "2027-01-08"); // Senin -> Jumat
  assert.equal(recommendedStartDate("2027-01-08"), "2027-01-08"); // Jumat -> hari ini
  assert.equal(recommendedStartDate("2027-01-10"), "2027-01-10"); // Minggu -> hari ini
});

test("refleksi dan pengingat mengikuti hari mulai pilihan pengguna", () => {
  const friday = "2027-01-08";
  assert.equal(daysUntilReflection(friday, "2027-01-08"), 0);
  assert.equal(daysUntilReflection(friday, "2027-01-14"), 1);
  assert.equal(daysUntilReflection(friday, "2027-01-15"), 0);
  // Minggu pertama belum perlu refleksi pada hari mulai.
  assert.equal(pendingReviewWeek(friday, "2027-01-08"), null);
  // H-3 sebelum hari refleksi berikutnya: minggu 1 mulai diingatkan.
  assert.equal(pendingReviewWeek(friday, "2027-01-12"), 1);
  assert.equal(shouldShowReviewReminder(friday, "2027-01-12"), true);
  // Pada hari refleksi (awal minggu ke-2): refleksi minggu 1.
  assert.equal(pendingReviewWeek(friday, "2027-01-15"), 1);
  assert.equal(shouldShowReviewReminder(friday, "2027-01-15"), true);
  // Di tengah minggu ke-2 tetap mengingatkan minggu 1.
  assert.equal(pendingReviewWeek(friday, "2027-01-18"), 1);
});

test("tanggal editable memberi tenggang pada hari refleksi", () => {
  const friday = "2027-01-08";
  assert.deepEqual(editableDates(friday, "2027-01-08"), ["2027-01-08"]);
  assert.deepEqual(editableDates(friday, "2027-01-15"), [
    "2027-01-08", "2027-01-09", "2027-01-10", "2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14", "2027-01-15",
  ]);
  assert.deepEqual(editableDates(friday, "2027-01-07"), []);
});

test("kunci progres historis terbuka sementara dengan izin admin", () => {
  const start = "2027-01-04"; // Senin
  const today = "2027-02-01"; // Senin, awal minggu ke-5
  const normal = editableDates(start, today);
  assert.deepEqual(normal[0], "2027-01-25");
  assert.equal(normal.at(-1), today);
  const granted = progressEditableDates(start, today, "2027-02-01T10:00:00Z", Date.parse("2027-02-01T09:00:00Z"));
  assert.equal(granted[0], start);
  assert.equal(granted.length, 29);
  assert.equal(granted.at(-1), today);
  assert.deepEqual(progressEditableDates(start, today, "2027-02-01T10:00:00Z", Date.parse("2027-02-01T11:00:00Z")), normal);
});

test("skor = total selesai ÷ total terjadwal, bukan rata-rata harian", () => {
  const daily = rule("a", {});
  const mwf = rule("b", { schedule_type: "weekdays", weekdays: [1, 3, 5] });
  const logs = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08"].map((d) => done("a", d));
  logs.push(done("b", "2027-01-04"));
  // 7 + 3 = 10 terjadwal, 5 + 1 = 6 selesai
  assert.deepEqual(weekScore([daily, mwf], logs, START, 1), { week: 1, planned: 10, completed: 6, score: 60 });
});

test("taktik bertenggat dihitung sekali di minggu tenggatnya", () => {
  const due = rule("d", { schedule_type: "due_week", due_week: 2 });
  assert.equal(weekScore([due], [], START, 1).planned, 0);
  // Minggu 2 masih berjalan dan belum selesai: belum dihitung gagal.
  assert.equal(weekScore([due], [], START, 2, "2027-01-13").planned, 0);
  assert.deepEqual(weekScore([due], [], START, 2), { week: 2, planned: 1, completed: 0, score: 0 });
  // Selesai lebih awal (minggu 1) tetap dihitung berhasil di minggu 2.
  assert.equal(weekScore([due], [done("d", "2027-01-06")], START, 2).score, 100);
});

test("rentang aktif taktik dihormati", () => {
  const late = rule("l", { active_from: "2027-01-07" });
  assert.equal(weekScore([late], [], START, 1).planned, 4);
  assert.equal(itemsForDate([late], [], START, "2027-01-05").length, 0);
});

test("periode minggu taktik membatasi tanggal aktif dan beban rata-rata", () => {
  assert.equal(isValidPeriodWeeks(1, 12), true);
  assert.equal(isValidPeriodWeeks(3, 2), false);
  assert.equal(isValidPeriodWeeks(0, 4), false);
  assert.deepEqual(periodDateRange(START, 2, 4), { start: "2027-01-11", end: "2027-01-31" });
  assert.equal(cycleWeek(START, periodDateRange(START, 2, 4).start), 2);
  assert.equal(cycleWeek(START, periodDateRange(START, 2, 4).end), 4);

  assert.deepEqual(tacticPeriodWeeks({ active_from: null, active_until: null }, START), { startWeek: 1, endWeek: 12 });
  assert.deepEqual(tacticPeriodWeeks({ active_from: "2027-01-18", active_until: "2027-02-07", period_start_week: null, period_end_week: null }, START), {
    startWeek: 3,
    endWeek: 5,
  });
  assert.deepEqual(tacticPeriodWeeks({ active_from: null, active_until: null, period_start_week: 2, period_end_week: 6 }, null), {
    startWeek: 2,
    endWeek: 6,
  });

  const daily = rule("d", {
    active_from: periodDateRange(START, 1, 4).start,
    active_until: periodDateRange(START, 1, 4).end,
    period_start_week: 1,
    period_end_week: 4,
  });
  assert.equal(tacticScheduledOccurrences(daily, START), 28);
  assert.equal(averageWeeklyLoad([daily]), 2.3);
  const mixedWeekdays = rule("m", {
    schedule_type: "weekdays",
    weekdays: [1, 3, 5],
    active_from: periodDateRange(START, 2, 2).start,
    active_until: periodDateRange(START, 2, 2).end,
    period_start_week: 2,
    period_end_week: 2,
  });
  assert.equal(tacticScheduledOccurrences(mixedWeekdays, START), 3);
  assert.equal(averageWeeklyLoad([daily, mixedWeekdays]), 2.6);
});

test("periode minggu tetap membatasi jadwal walau tanggal aktif kosong atau selebar siklus", () => {
  // Taktik harian periode minggu 1-4: hanya muncul 28 hari, bukan 84 hari.
  const fromWeeksOnly = rule("p", { period_start_week: 1, period_end_week: 4 });
  assert.equal(tacticScheduledOccurrences(fromWeeksOnly, START), 28);
  assert.equal(itemsForDate([fromWeeksOnly], [], START, "2027-01-05").length, 1);
  assert.equal(itemsForDate([fromWeeksOnly], [], START, "2027-02-08").length, 0); // minggu 6
  assert.equal(weekScore([fromWeeksOnly], [], START, 5).planned, 0);

  // Tanggal aktif lama selebar 12 minggu tidak boleh mengalahkan periode 1-4.
  const staleDates = rule("s", {
    active_from: "2027-01-04",
    active_until: "2027-03-28",
    period_start_week: 1,
    period_end_week: 4,
  });
  assert.equal(tacticScheduledOccurrences(staleDates, START), 28);
  assert.equal(weekScore([staleDates], [], START, 1).planned, 7);
  assert.equal(weekScore([staleDates], [], START, 5).planned, 0);
  // Basis base coin memakai kemunculan periode (28), bukan seluruh siklus (84).
  assert.equal(remainingScheduledOccurrences([staleDates], START, START), 28);
  assert.equal(remainingScheduledOccurrences([fromWeeksOnly], START, START), 28);
});

test("status skor mengikuti target 85%", () => {
  assert.equal(scoreStatus(85), "baik");
  assert.equal(scoreStatus(70), "cukup");
  assert.equal(scoreStatus(69), "kurang");
});
