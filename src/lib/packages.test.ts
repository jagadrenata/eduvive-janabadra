import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PACKAGE_CATALOG,
  appearanceLimitReason,
  baseCoinPerTactic,
  countAppearanceCustomizations,
  evCoinToRupiah,
  evCoinWithdrawalWindow,
  formatEvCoin,
  getPackageDef,
  packageFeatureList,
} from "./packages.ts";
import {
  STREAK_MILESTONES,
  latestStreakMilestone,
  nextStreakMilestone,
  streakCelebrationKey,
  streakShareText,
} from "./streak.ts";

test("katalog paket sesuai ketentuan", () => {
  assert.equal(PACKAGE_CATALOG.free.price, 0);
  assert.equal(PACKAGE_CATALOG.free.accumulatedCoin, 0);
  assert.equal(PACKAGE_CATALOG.free.partnership, false);
  assert.equal(PACKAGE_CATALOG.junior.price, 90_000);
  assert.equal(PACKAGE_CATALOG.junior.accumulatedCoin, 90_000);
  assert.equal(PACKAGE_CATALOG.junior.appearanceLimit, 3);
  assert.equal(PACKAGE_CATALOG.junior.partnership, true);
  assert.equal(PACKAGE_CATALOG.junior.mentoring, true);
  assert.equal(PACKAGE_CATALOG.senior.price, 180_000);
  assert.equal(PACKAGE_CATALOG.senior.accumulatedCoin, 180_000);
  assert.equal(PACKAGE_CATALOG.senior.appearanceLimit, 6);
  assert.equal(PACKAGE_CATALOG.senior.aiReminder, true);
  assert.equal(PACKAGE_CATALOG.senior.aiScoring, true);
  assert.equal(getPackageDef("tidak-ada").code, "free");
  assert.ok(packageFeatureList(PACKAGE_CATALOG.senior).some((f) => f.includes("6 pengaturan tampilan")));
});

test("base coin dibagi rata ke taktik yang dibuat", () => {
  assert.equal(baseCoinPerTactic(90_000, 12), 7_500);
  assert.equal(baseCoinPerTactic(90_000, 7), 12_857);
  assert.equal(baseCoinPerTactic(180_000, 0), 0);
  assert.equal(baseCoinPerTactic(0, 5), 0);
  assert.equal(baseCoinPerTactic(-1, 5), 0);
});

test("penukaran EV Coin hanya Minggu 08.00–24.00", () => {
  assert.equal(evCoinWithdrawalWindow(6, 600).allowed, false);
  assert.equal(evCoinWithdrawalWindow(7, 7 * 60 + 59).allowed, false);
  assert.equal(evCoinWithdrawalWindow(7, 8 * 60).allowed, true);
  assert.equal(evCoinWithdrawalWindow(7, 23 * 60 + 59).allowed, true);
  assert.equal(evCoinWithdrawalWindow(7, 24 * 60).allowed, false);
  assert.equal(evCoinWithdrawalWindow(1, 12 * 60).allowed, false);
  assert.equal(evCoinToRupiah(9000), 9000);
  assert.equal(formatEvCoin(9000), "9.000 EV Coin");
});

test("batas pengaturan tampilan paket", () => {
  const basic = { theme: "merah", mode: "system", ornament: "off", avatar: null, daily_quote: true };
  assert.equal(countAppearanceCustomizations(basic), 0);
  assert.equal(countAppearanceCustomizations({ ...basic, theme: "biru", mode: "dark" }), 2);
  assert.equal(countAppearanceCustomizations({ ...basic, ornament: "grid", avatar: "pelajar", daily_quote: false, hasPhoto: true }), 4);
  assert.equal(appearanceLimitReason(1, 1), null);
  assert.match(appearanceLimitReason(1, 2, "Free") ?? "", /hanya mendukung 1 pengaturan tampilan/);
});

test("milestone streak dan teks berbagi", () => {
  assert.deepEqual([...STREAK_MILESTONES].slice(0, 1), [7]);
  assert.equal(latestStreakMilestone(6), null);
  assert.equal(latestStreakMilestone(7), 7);
  assert.equal(latestStreakMilestone(45), 30);
  assert.equal(nextStreakMilestone(7), 14);
  assert.equal(nextStreakMilestone(100), null);
  assert.match(streakShareText({ name: "Rani", partnerName: "Budi", streak: 7 }), /Streak 7 hari/);
  assert.equal(streakCelebrationKey("abc", 7), "eduvive:streak-celebrated:abc:7");
});
