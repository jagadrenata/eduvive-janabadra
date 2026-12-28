import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PACKAGE_CATALOG,
  appearanceLimitReason,
  baseCoinFromPool,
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
import { remainingScheduledOccurrences, tacticScheduledOccurrences, totalScheduledOccurrences } from "./schedule.ts";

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

test("base coin dibagi ke sisa kemunculan taktik terjadwal", () => {
  assert.equal(baseCoinPerTactic(90_000, 12), 7_500);
  assert.equal(baseCoinPerTactic(90_000, 7), 12_857);
  assert.equal(baseCoinPerTactic(180_000, 0), 0);
  assert.equal(baseCoinPerTactic(0, 5), 0);
  assert.equal(baseCoinPerTactic(-1, 5), 0);
  assert.equal(baseCoinFromPool(45_000, 6), 7_500);
  assert.equal(baseCoinFromPool(0, 6), 0);
  assert.equal(baseCoinFromPool(30_000, 0), 0);
  assert.equal(baseCoinFromPool(5, 10), 1);
  assert.equal(baseCoinFromPool(1, 10), 1);
  assert.equal(baseCoinFromPool(-100, 10), 0);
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

test("jumlah kemunculan taktik mengikuti jadwal aktif dan due week", () => {
  const base = {
    id: "t",
    weekdays: null,
    due_week: null,
    evidence_type: "check" as const,
    count_target: null,
    active_from: null,
    active_until: null,
  };
  assert.equal(tacticScheduledOccurrences({ ...base, schedule_type: "daily" }, "2026-01-05"), 84);
  assert.equal(tacticScheduledOccurrences({ ...base, schedule_type: "weekdays", weekdays: [1, 3] }, "2026-01-05"), 24);
  assert.equal(tacticScheduledOccurrences({ ...base, schedule_type: "due_week", due_week: 4 }, "2026-01-05"), 1);
  assert.equal(
    tacticScheduledOccurrences(
      { ...base, schedule_type: "daily", active_from: "2026-01-12", active_until: "2026-01-18" },
      "2026-01-05",
    ),
    7,
  );
  const tactics = [
    { ...base, id: "a", schedule_type: "daily" as const },
    { ...base, id: "b", schedule_type: "due_week" as const, due_week: 12 },
  ];
  assert.equal(totalScheduledOccurrences(tactics, "2026-01-05"), 85);
  assert.equal(totalScheduledOccurrences(tactics, "2026-01-05", "2026-01-08"), 82);
  assert.equal(remainingScheduledOccurrences(tactics, "2026-01-05", "2026-01-05"), 85);
  assert.equal(remainingScheduledOccurrences(tactics, "2026-01-05", "2026-01-08"), 82);
  // Kunci reward sebelum tanggal acuan tidak mengurangi sisa kemunculan di depan.
  assert.equal(
    remainingScheduledOccurrences(tactics, "2026-01-05", "2026-01-08", ["tactic_reward:a:2026-01-05", "tactic_reward:a:2026-01-06"]),
    82,
  );
  // Kunci reward hari ini/ke depan dan due week mengurangi sisa kemunculan.
  assert.equal(
    remainingScheduledOccurrences(tactics, "2026-01-05", "2026-01-08", [
      "tactic_reward:a:2026-01-08",
      "tactic_reward:due:b",
    ]),
    80,
  );
  assert.equal(remainingScheduledOccurrences(tactics, "2026-01-05", "2026-03-29"), 2);
  assert.equal(remainingScheduledOccurrences(tactics, "2026-01-05", "2026-03-30"), 0);
  assert.equal(remainingScheduledOccurrences(tactics, "2026-01-05", "2026-04-10"), 0);
});

test("sisa kemunculan siklus impor 7 minggu hanya menghitung mulai hari ini", () => {
  const base = {
    weekdays: null,
    due_week: null,
    evidence_type: "check" as const,
    count_target: null,
    active_from: null,
    active_until: null,
  };
  const tactics = [
    { ...base, id: "harian", schedule_type: "daily" as const },
    { ...base, id: "mingguan", schedule_type: "weekdays" as const, weekdays: [5] },
    { ...base, id: "tenggat8", schedule_type: "due_week" as const, due_week: 8 },
    { ...base, id: "tenggat7", schedule_type: "due_week" as const, due_week: 7 },
  ];
  // Mulai Senin 9 Nov 2026; hari ini Senin 28 Des 2026 (awal minggu ke-8).
  // Harian 35 hari + Jumat 5 kali + tenggat minggu 8 = 41; tenggat minggu 7 sudah lewat.
  assert.equal(remainingScheduledOccurrences(tactics, "2026-11-09", "2026-12-28"), 41);
  assert.equal(
    remainingScheduledOccurrences(tactics, "2026-11-09", "2026-12-28", [
      "tactic_reward:harian:2026-12-28",
      "tactic_reward:mingguan:2027-01-01",
      "tactic_reward:due:tenggat8",
    ]),
    38,
  );
});

test("total base coin saat semua kemunculan selesai sama dengan accumulated coin", () => {
  for (const [base, occurrences] of [
    [90_000, 84],
    [180_000, 37],
    [5, 10],
    [1, 84],
  ] as const) {
    let pool = base;
    let remaining = occurrences;
    let earned = 0;
    while (remaining > 0) {
      const amount = baseCoinFromPool(pool, remaining);
      earned += amount;
      pool -= amount;
      remaining -= 1;
    }
    assert.equal(earned, base, `base ${base} x ${occurrences}`);
    assert.equal(pool, 0);
  }
});
