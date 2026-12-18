import assert from "node:assert/strict";
import { test } from "node:test";
import {
  compareTacticKeys,
  depositWindow,
  formatDuration,
  greenLevel,
  isMorningWindow,
  isPlanLocked,
  maturationStatus,
  parseStartMinutes,
  pressGreenLevel,
  stakeTopupEffectiveWeek,
  stakeWeeklyAmount,
  tacticScheduleLabel,
  tacticSortKey,
  topupWeeklyAmount,
  withdrawalWindow,
} from "./commitment.ts";
import { parseMode, parseOrnament, parseTheme } from "./theme.ts";
import { DAILY_QUOTES, dailyQuote, MIN_STAKE, STAKE_WEEKS } from "./constants.ts";

test("jendela pagi dan kotak hijau", () => {
  assert.equal(isMorningWindow(4 * 60 + 59), false);
  assert.equal(isMorningWindow(5 * 60), true);
  assert.equal(isMorningWindow(8 * 60 + 59), true);
  assert.equal(isMorningWindow(9 * 60), false);
  assert.equal(greenLevel(0), 0);
  assert.equal(greenLevel(299), 0);
  assert.equal(greenLevel(300), 1);
  assert.equal(greenLevel(600), 2);
  assert.equal(greenLevel(900), 3);
});

test("tingkat kotak hijau menurut waktu tekan modal harian", () => {
  assert.equal(pressGreenLevel(1 * 60 + 59), 1);
  assert.equal(pressGreenLevel(2 * 60), 3);
  assert.equal(pressGreenLevel(8 * 60 + 59), 3);
  assert.equal(pressGreenLevel(9 * 60), 2);
  assert.equal(pressGreenLevel(11 * 60 + 59), 2);
  assert.equal(pressGreenLevel(12 * 60), 1);
  assert.equal(pressGreenLevel(0), 1);
  assert.equal(pressGreenLevel(23 * 60 + 59), 1);
});

test("kunci rencana setelah siklus dimulai", () => {
  assert.equal(isPlanLocked("2026-12-14", "2026-12-13"), false);
  assert.equal(isPlanLocked("2026-12-14", "2026-12-14"), true);
  assert.equal(isPlanLocked("2026-12-14", "2027-01-05"), true);
  assert.equal(isPlanLocked(null, "2026-12-14"), false);
});

test("tambahan taruhan berlaku mulai minggu berikutnya", () => {
  assert.equal(stakeTopupEffectiveWeek(0), 1);
  assert.equal(stakeTopupEffectiveWeek(1), 2);
  assert.equal(stakeTopupEffectiveWeek(11), 12);
  assert.equal(stakeTopupEffectiveWeek(12), null);
  const weekly = Array.from({ length: 12 }, (_, i) => topupWeeklyAmount(80_000, 5, i + 1));
  assert.equal(weekly.slice(0, 4).every((v) => v === 0), true);
  assert.equal(weekly.slice(4).reduce((a, b) => a + b, 0), 80_000);
  assert.equal(weekly[4], 10_000);
  assert.equal(weekly[11], 10_000);
  assert.equal(topupWeeklyAmount(10_000, 12, 12), 10_000);
  assert.equal(topupWeeklyAmount(5, 12, 11), 0);
});

test("label batas waktu taktik dalam tabel", () => {
  assert.equal(tacticScheduleLabel({ schedule_type: "daily", weekdays: null, due_week: null }), "Setiap Hari");
  assert.equal(tacticScheduleLabel({ schedule_type: "weekdays", weekdays: [7], due_week: null }), "Setiap Minggu");
  assert.equal(tacticScheduleLabel({ schedule_type: "weekdays", weekdays: [6], due_week: null }), "Setiap Hari Sabtu");
  assert.equal(tacticScheduleLabel({ schedule_type: "weekdays", weekdays: [1, 2, 3, 4, 5, 6, 7], due_week: null }), "Setiap Hari");
  assert.equal(tacticScheduleLabel({ schedule_type: "weekdays", weekdays: [1, 3], due_week: null }), "Setiap Senin, Rabu");
  assert.equal(tacticScheduleLabel({ schedule_type: "due_week", weekdays: null, due_week: 4 }), "Selesai minggu ke-4");
});

test("pembagian taruhan ke 12 minggu adalah integer rupiah", () => {
  assert.equal(MIN_STAKE, 90_000);
  assert.equal(STAKE_WEEKS, 12);
  const weekly = Array.from({ length: 12 }, (_, i) => stakeWeeklyAmount(100_000, i + 1));
  assert.equal(weekly.reduce((a, b) => a + b, 0), 100_000);
  assert.equal(weekly[0], 8334);
  assert.equal(weekly[4], 8333);
  assert.equal(weekly[11], 8333);
  assert.equal(stakeWeeklyAmount(90_000, 1), 7500);
  assert.equal(stakeWeeklyAmount(90_000, 0), 0);
});

test("pematangan visi minimal 48 jam", () => {
  const start = new Date("2026-12-17T00:00:00.000Z");
  const before = maturationStatus(start, new Date("2026-12-18T23:59:00.000Z"));
  assert.equal(before.ready, false);
  assert.equal(before.remainingMs, 60_000);
  const ready = maturationStatus(start, new Date("2026-12-19T00:00:00.000Z"));
  assert.equal(ready.ready, true);
  assert.equal(maturationStatus(null, start).ready, false);
  assert.match(formatDuration(48 * 3_600_000), /2 hari/);
});

test("jendela penarikan dan maintenance hari Minggu", () => {
  assert.equal(withdrawalWindow(6, 9 * 60).allowed, false);
  assert.equal(withdrawalWindow(7, 4 * 60).allowed, false);
  assert.equal(withdrawalWindow(7, 6 * 60).allowed, false);
  assert.equal(withdrawalWindow(7, 8 * 60).allowed, true);
  assert.equal(withdrawalWindow(7, 20 * 60).allowed, true);
  assert.equal(depositWindow(7, 6 * 60).allowed, false);
  assert.equal(depositWindow(7, 8 * 60).allowed, true);
  assert.equal(depositWindow(6, 6 * 60).allowed, true);
});

test("urutan taktik: jam belajar, jam mulai, prioritas target", () => {
  assert.equal(parseStartMinutes("06:15:00"), 375);
  assert.equal(parseStartMinutes("6:15"), 375);
  assert.equal(parseStartMinutes(null), null);

  const learned = tacticSortKey({ usual: 420, startTime: "07:00", goalOrder: 2, sortOrder: 5 });
  const started = tacticSortKey({ usual: null, startTime: "06:00", goalOrder: 0, sortOrder: 0 });
  const priority = tacticSortKey({ usual: null, startTime: null, goalOrder: 0, sortOrder: 1 });
  assert.deepEqual([...learned], [0, 420, 2, 5]);
  assert.equal(compareTacticKeys(learned, started) < 0, true);
  assert.equal(compareTacticKeys(started, priority) < 0, true);
  assert.equal(learned[0], 0);
});

test("parser tema dan kutipan harian deterministik", () => {
  assert.equal(parseTheme("hijau"), "hijau");
  assert.equal(parseTheme("ungu"), "merah");
  assert.equal(parseMode("dark"), "dark");
  assert.equal(parseMode(undefined), "system");
  assert.equal(parseOrnament("dots"), "dots");
  assert.equal(parseOrnament(""), "off");
  assert.equal(dailyQuote("2026-12-17"), dailyQuote("2026-12-17"));
  assert.equal(DAILY_QUOTES.includes(dailyQuote("2026-12-17") as (typeof DAILY_QUOTES)[number]), true);
});
