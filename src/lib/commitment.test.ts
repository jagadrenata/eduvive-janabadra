import assert from "node:assert/strict";
import { test } from "node:test";
import {
  compareTacticKeys,
  depositWindow,
  formatDuration,
  greenLevel,
  isMorningWindow,
  maturationStatus,
  parseStartMinutes,
  stakeWeeklyAmount,
  tacticSortKey,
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
