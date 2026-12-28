import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays } from "./schedule.ts";
import { progressImportExample, parseProgressImport } from "./progress-import.ts";

const START = "2026-11-09"; // Senin
const TODAY = "2026-12-28"; // Senin, awal minggu ke-8

test("contoh impor 7 minggu memuat visi, rencana, dan progres yang valid", () => {
  const example = progressImportExample(START);
  const parsed = parseProgressImport(example, TODAY);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  assert.equal(parsed.cycle.startDate, START);
  assert.equal(parsed.cycle.commitmentName, "Nama Lengkap");
  assert.ok(parsed.vision.nodes.some((node) => node.horizon === "12w" && node.code === "12W.01"));
  assert.equal(parsed.vision.links.length, 1);
  assert.equal(parsed.plan.goals.length, 1);
  assert.equal(parsed.plan.tactics.length, 3);
  assert.equal(parsed.progress.length, 3);

  assert.deepEqual(parsed.progress[0].dates[0], "2026-11-09");
  assert.deepEqual(parsed.progress[0].dates.at(-1), "2026-12-27");
  assert.equal(parsed.progress[0].fromRange, true);
  assert.equal(parsed.progress[1].done, true);
  assert.equal(parsed.progress[1].tacticCode, "T1.2");
  assert.deepEqual(parsed.progress[1].dates, ["2026-11-13", "2026-11-27", "2026-12-25"]);
  assert.equal(parsed.progress[1].note, "Konsultasi bab 1-3");
  assert.equal(parsed.progress[2].tacticCode, "T1.3");
  assert.equal(parsed.progress[2].done, false);
  assert.equal(parsed.progress[2].workflowStatus, null);
  assert.equal(parsed.progress[2].note, "Bab 3 masih direvisi");
});

test("contoh impor valid untuk tanggal mulai di semua hari dalam seminggu", () => {
  for (let offset = 0; offset < 7; offset++) {
    const start = addDays("2026-11-09", offset);
    const today = addDays(start, 49);
    const parsed = parseProgressImport(progressImportExample(start), today);
    assert.equal(parsed.ok, true, `mulai ${start} hari ini ${today}`);
  }
});

test("format impor menerima target dan taktik gabungan serta status alur", () => {
  const parsed = parseProgressImport(
    `# SIKLUS
mulai: ${START}
nama: Komitmen saya

# VISI
12W.01 = Wisuda tepat waktu

# TARGET & TAKTIK
T1 = Lulus skripsi | visi: 12W.01 | metrik: 0 -> 100 %
T1.1 = Menulis skripsi | jadwal: harian | bukti: centang | metode: status
T1.2 = Konsultasi pembimbing | jadwal: mingguan jumat | bukti: catatan | metode: activity_log

# PROGRES
T1.1 = 2026-11-09, 2026-11-10 | belum | status: IN_PROGRESS | catatan: Bab 2
T1.1 = 2026-11-11 | DONE
T1.2 = 2026-11-13 | selesai
`,
    TODAY,
  );
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.plan.goals.length, 1);
  assert.equal(parsed.plan.tactics.length, 2);
  assert.equal(parsed.progress[0].done, false);
  assert.equal(parsed.progress[0].workflowStatus, "IN_PROGRESS");
  assert.equal(parsed.progress[0].note, "Bab 2");
  assert.equal(parsed.progress[1].done, true);
  assert.equal(parsed.progress[1].workflowStatus, "DONE");
});

test("impor menolak tanggal masa depan, tanggal di luar jadwal, dan format salah", () => {
  const future = parseProgressImport(progressImportExample(START), "2026-12-26");
  assert.equal(future.ok, false);
  if (!future.ok) assert.match(future.error, /belum tiba/);

  const base = (progress: string) => `# SIKLUS
mulai: ${START}

# VISI
12W.01 = Wisudaku

# TARGET
T1 = Skripsi | visi: 12W.01 | metrik: 0 -> 100 %

# TAKTIK
T1.1 = Konsultasi | jadwal: mingguan jumat | periode: 1-2 | bukti: catatan | metode: activity_log

# PROGRES
${progress}
`;

  // 2026-11-12 adalah Kamis, bukan jadwal Jumat.
  const wrongDay = parseProgressImport(
    base("T1.1 = 2026-11-12 | selesai"),
    TODAY,
  );
  assert.equal(wrongDay.ok, false);
  if (!wrongDay.ok) assert.match(wrongDay.error, /bukan jadwal T1\.1/);

  // Rentang tanggal menyaring hari yang tidak sesuai jadwal.
  const range = parseProgressImport(base("T1.1 = 2026-11-09 s/d 2026-11-20 | selesai"), TODAY);
  assert.equal(range.ok, true);
  if (range.ok) assert.deepEqual(range.progress[0].dates, ["2026-11-13", "2026-11-20"]);

  // Di luar periode berlaku taktik ditolak meskipun harinya sesuai.
  const outsidePeriod = parseProgressImport(base("T1.1 = 2026-11-27 | selesai"), TODAY);
  assert.equal(outsidePeriod.ok, false);
  if (!outsidePeriod.ok) assert.match(outsidePeriod.error, /bukan jadwal T1\.1/);

  const missingStart = parseProgressImport("# VISI\n12W.01 = Visi", TODAY);
  assert.equal(missingStart.ok, false);
  if (!missingStart.ok) assert.match(missingStart.error, /tanggal mulai/);

  const unknownSection = parseProgressImport(progressImportExample(START).replace("# SIKLUS", "# LAIN"), TODAY);
  assert.equal(unknownSection.ok, false);
  if (!unknownSection.ok) assert.match(unknownSection.error, /tidak dikenal/);

  const conflict = parseProgressImport(
    base("T1.1 = 2026-11-13 | selesai | belum"),
    TODAY,
  );
  assert.equal(conflict.ok, false);
  if (!conflict.ok) assert.match(conflict.error, /lebih dari sekali/);

  const badStatus = parseProgressImport(
    base("T1.1 = 2026-11-13 | status: TERTUNDA"),
    TODAY,
  );
  assert.equal(badStatus.ok, false);
  if (!badStatus.ok) assert.match(badStatus.error, /tidak dikenal/);
});
