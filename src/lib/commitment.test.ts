import assert from "node:assert/strict";
import { test } from "node:test";
import {
  compareTacticKeys,
  formatDuration,
  greenLevel,
  isMorningWindow,
  isPlanEditable,
  isPlanLocked,
  maturationStatus,
  parseStartMinutes,
  pressGreenLevel,
  tacticAgendaSortKey,
  tacticScheduleLabel,
  tacticSortKey,
} from "./commitment.ts";
import { parseMode, parseOrnament, parseTheme } from "./theme.ts";
import { DAILY_QUOTES, dailyQuote } from "./constants.ts";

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
  assert.equal(isPlanEditable("2026-12-14", "2026-12-14", "2099-01-01T00:00:00Z", Date.parse("2026-12-14T00:00:00Z")), true);
  assert.equal(isPlanEditable("2026-12-14", "2026-12-14", "2026-12-13T00:00:00Z", Date.parse("2026-12-14T00:00:00Z")), false);
});

test("label batas waktu taktik dalam tabel", () => {
  assert.equal(tacticScheduleLabel({ schedule_type: "daily", weekdays: null, due_week: null }), "Setiap Hari");
  assert.equal(tacticScheduleLabel({ schedule_type: "weekdays", weekdays: [7], due_week: null }), "Setiap Minggu");
  assert.equal(tacticScheduleLabel({ schedule_type: "weekdays", weekdays: [6], due_week: null }), "Setiap Hari Sabtu");
  assert.equal(tacticScheduleLabel({ schedule_type: "weekdays", weekdays: [1, 2, 3, 4, 5, 6, 7], due_week: null }), "Setiap Hari");
  assert.equal(tacticScheduleLabel({ schedule_type: "weekdays", weekdays: [1, 3], due_week: null }), "Setiap Senin, Rabu");
  assert.equal(tacticScheduleLabel({ schedule_type: "due_week", weekdays: null, due_week: 4 }), "Selesai minggu ke-4");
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

test("agenda taktik mengutamakan waktu acuan yang sedang atau hampir tiba", () => {
  const atNow = tacticAgendaSortKey({ usual: null, startTime: "10:00", goalOrder: 3, sortOrder: 2, now: 600 });
  const soon = tacticAgendaSortKey({ usual: null, startTime: "10:15", goalOrder: 0, sortOrder: 0, now: 600 });
  const passed = tacticAgendaSortKey({ usual: null, startTime: "09:30", goalOrder: 1, sortOrder: 1, now: 600 });
  const noTime = tacticAgendaSortKey({ usual: null, startTime: null, goalOrder: 0, sortOrder: 0, now: 600 });
  assert.equal(compareTacticKeys(atNow, soon) < 0, true);
  assert.equal(compareTacticKeys(soon, passed) < 0, true);
  assert.equal(compareTacticKeys(passed, noTime) < 0, true);

  // Tanpa jam sekarang (mis. melihat tanggal lain), urut maju berdasarkan jam acuan.
  const morning = tacticAgendaSortKey({ usual: null, startTime: "06:00", goalOrder: 5, sortOrder: 5, now: null });
  const evening = tacticAgendaSortKey({ usual: null, startTime: "20:00", goalOrder: 0, sortOrder: 0, now: null });
  assert.equal(compareTacticKeys(morning, evening) < 0, true);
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
