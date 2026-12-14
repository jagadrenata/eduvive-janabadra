import assert from "node:assert/strict";
import { test } from "node:test";
import { buildInsights, typicalMinute, usualTimes, type InsightInput, type InsightLog, type InsightTactic } from "./insights.ts";
import { addDays } from "./schedule.ts";
import { formatClock, localParts, parseClock, zonedToUtcIso } from "./time.ts";

const START = "2027-01-04"; // Senin
const tactic = (id: string, title: string, extra: Partial<InsightTactic> = {}): InsightTactic => ({
  id,
  title,
  schedule_type: "daily",
  weekdays: null,
  due_week: null,
  evidence_type: "check",
  count_target: null,
  active_from: null,
  active_until: null,
  ...extra,
});
const log = (tactic_id: string, log_date: string, minutes: number | null, done = true): InsightLog => ({ tactic_id, log_date, done, count: 0, minutes });

function input(partial: Partial<InsightInput>): InsightInput {
  return { today: "2027-01-14", now: 600, startDate: START, tactics: [], logs: [], visionViews: [], visionFrequency: null, scores: [], streak: 0, ...partial };
}

test("jam lokal dan konversi zona waktu", () => {
  assert.equal(formatClock(370), "06.10");
  assert.equal(parseClock("06:10"), 370);
  assert.equal(parseClock("25:00"), null);
  // 06.10 WIB = 23.10 UTC hari sebelumnya.
  assert.equal(zonedToUtcIso("2027-01-14", "06:10", "Asia/Jakarta"), "2027-01-13T23:10:00.000Z");
  assert.deepEqual(localParts("2027-01-13T23:10:00.000Z", "Asia/Jakarta"), { date: "2027-01-14", minutes: 370 });
  assert.deepEqual(localParts("2027-01-13T23:10:00.000Z", "Asia/Jayapura"), { date: "2027-01-14", minutes: 490 });
});

test("jam biasa butuh minimal 3 data yang konsisten", () => {
  assert.equal(typicalMinute([360, 370]), null);
  assert.equal(typicalMinute([360, 370, 380]), 370);
  assert.equal(typicalMinute([300, 700, 1200]), null); // terlalu tersebar
  const usual = usualTimes([log("a", "2027-01-11", 360), log("a", "2027-01-12", 370), log("a", "2027-01-13", 380), log("a", "2027-01-13", null)], "2027-01-14");
  assert.equal(usual.get("a"), 370);
});

test("taktik yang lewat dari jam biasanya memunculkan peringatan", () => {
  const tactics = [tactic("a", "Baca 10 halaman")];
  const logs = ["2027-01-11", "2027-01-12", "2027-01-13"].map((d) => log("a", d, 370));
  const early = buildInsights(input({ tactics, logs, now: 380 }));
  assert.equal(early.some((i) => i.id === "overdue"), false);
  const late = buildInsights(input({ tactics, logs, now: 8 * 60 + 30 }));
  const overdue = late.find((i) => i.id === "overdue");
  assert.ok(overdue);
  assert.match(overdue.title, /Baca 10 halaman.*06\.10/);
  assert.equal(late[0].id, "overdue", "peringatan paling atas");
  // Sudah dicentang hari ini: tidak ada peringatan.
  const done = buildInsights(input({ tactics, logs: [...logs, log("a", "2027-01-14", 500)], now: 600 }));
  assert.equal(done.some((i) => i.id === "overdue"), false);
});

test("pengingat sebentar lagi untuk taktik dalam 2 jam ke depan", () => {
  const tactics = [tactic("a", "Latihan soal")];
  const logs = ["2027-01-11", "2027-01-12", "2027-01-13"].map((d) => log("a", d, 19 * 60));
  const r = buildInsights(input({ tactics, logs, now: 18 * 60 }));
  assert.match(r.find((i) => i.id === "upcoming")?.title ?? "", /Latihan soal/);
});

test("rekomendasi membaca visi mengikuti jam kebiasaan", () => {
  const views = ["2027-01-11", "2027-01-12", "2027-01-13"].map((date) => ({ date, minutes: 340 }));
  const before = buildInsights(input({ visionFrequency: "daily", visionViews: views, now: 300 }));
  assert.match(before.find((i) => i.id === "vision")?.title ?? "", /05\.40/);
  const after = buildInsights(input({ visionFrequency: "daily", visionViews: views, now: 420 }));
  const v = after.find((i) => i.id === "vision");
  assert.equal(v?.tone, "warning");
  assert.match(v?.body ?? "", /sekitar pukul 05\.40/);
  const viewed = buildInsights(input({ visionFrequency: "daily", visionViews: [...views, { date: "2027-01-14", minutes: 350 }], now: 420 }));
  assert.equal(viewed.some((i) => i.id === "vision"), false);
});

test("skor minggu lalu dan hari terlemah", () => {
  const scores = [{ week: 1, planned: 20, completed: 12, score: 60 }, { week: 2, planned: 10, completed: 5, score: null }];
  const r = buildInsights(input({ scores }));
  const lw = r.find((i) => i.id === "last-week");
  assert.equal(lw?.tone, "warning");
  assert.match(lw?.title ?? "", /60%, kurang 5 item/);

  // 3 minggu data: semua hari selesai kecuali Sabtu.
  const today = "2027-01-25";
  const tactics = [tactic("a", "Olahraga")];
  const logs: InsightLog[] = [];
  for (let d = START; d < today; d = addDays(d, 1)) {
    const saturday = new Date(`${d}T00:00:00Z`).getUTCDay() === 6;
    if (!saturday) logs.push(log("a", d, null));
  }
  const weak = buildInsights(input({ today, tactics, logs })).find((i) => i.id === "weak-day");
  assert.match(weak?.title ?? "", /Sabtu/);
});

test("jam produktif dan kebiasaan mencentang malam", () => {
  const tactics = [tactic("a", "A"), tactic("b", "B")];
  const days = ["2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-11"];
  const morning = days.flatMap((d) => [log("a", d, 330), log("b", d, 360)]);
  assert.match(buildInsights(input({ tactics, logs: morning })).find((i) => i.id === "productive-window")?.title ?? "", /05\.00–07\.00/);
  const night = days.flatMap((d) => [log("a", d, 22 * 60), log("b", d, 22 * 60 + 30)]);
  const r = buildInsights(input({ tactics, logs: night }));
  assert.ok(r.some((i) => i.id === "late-logging"));
  assert.equal(r.some((i) => i.id === "productive-window"), false);
});
