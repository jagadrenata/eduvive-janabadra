// Jalankan: npm test  (Node 23+ menjalankan TypeScript langsung)
import assert from "node:assert/strict";
import { test } from "node:test";
import { cycleWeek, isoWeekday, itemsForDate, mondayOf, scoreStatus, weekRange, weekScore, type LogEntry, type TacticRule } from "./schedule.ts";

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

test("tanggal dan minggu siklus", () => {
  assert.equal(isoWeekday(START), 1);
  assert.equal(mondayOf("2027-01-10"), START);
  assert.equal(cycleWeek(START, "2027-01-10"), 1);
  assert.equal(cycleWeek(START, "2027-01-11"), 2);
  assert.deepEqual(weekRange(START, 12), { start: "2027-03-22", end: "2027-03-28", dates: weekRange(START, 12).dates });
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

test("status skor mengikuti target 85%", () => {
  assert.equal(scoreStatus(85), "baik");
  assert.equal(scoreStatus(70), "cukup");
  assert.equal(scoreStatus(69), "kurang");
});
