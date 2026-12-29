import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays } from "./schedule.ts";
import {
  buildProgressImportTactics,
  progressImportExample,
  progressMatrixOccurrenceDates,
  parseProgressImport,
  parseProgressImportForm,
  type ProgressImportTactic,
} from "./progress-import.ts";

const START = "2026-11-09"; // Senin
const TODAY = "2026-12-28"; // Senin, awal minggu ke-8

const TACTICS: ProgressImportTactic[] = [
  { code: "T1.1", title: "Menulis skripsi", schedule_type: "daily", weekdays: null, due_week: null, evidence_type: "check", count_target: null },
  { code: "T1.2", title: "Konsultasi pembimbing", schedule_type: "weekdays", weekdays: [5], due_week: null, evidence_type: "note", count_target: null },
  {
    code: "T1.3",
    title: "Ujian komprehensif",
    schedule_type: "due_week",
    weekdays: null,
    due_week: 8,
    evidence_type: "check",
    count_target: null,
  },
];

test("kode taktik mengikuti urutan target lalu taktik pada rencana yang sudah ada", () => {
  const coded = buildProgressImportTactics(
    [{ id: "g1" }, { id: "g2" }],
    [
      { id: "t1", goal_id: "g1", title: "A", schedule_type: "daily" as const, weekdays: null, due_week: null },
      { id: "t2", goal_id: "g1", title: "B", schedule_type: "daily" as const, weekdays: null, due_week: null },
      { id: "t3", goal_id: "g2", title: "C", schedule_type: "daily" as const, weekdays: null, due_week: null },
    ],
  );
  assert.deepEqual(
    coded.map((tactic) => [tactic.code, tactic.id]),
    [
      ["T1.1", "t1"],
      ["T1.2", "t2"],
      ["T2.1", "t3"],
    ],
  );
});

test("contoh impor hanya memuat siklus dan progres untuk taktik rencana", () => {
  const example = progressImportExample(START, TACTICS, TODAY);
  assert.match(example, /# SIKLUS/);
  assert.match(example, /# PROGRES/);
  assert.doesNotMatch(example, /# VISI|# TARGET|# TAKTIK/);

  const parsed = parseProgressImport(example, { tactics: TACTICS, today: TODAY });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  assert.equal(parsed.cycle.startDate, START);
  assert.equal(parsed.cycle.commitmentName, "Nama Lengkap");
  assert.equal(parsed.progress.length, 3);
  assert.equal(parsed.progress[0].tacticCode, "T1.1");
  assert.equal(parsed.progress[0].dates[0], "2026-11-09");
  assert.equal(parsed.progress[0].dates.length, 3);
  assert.deepEqual(parsed.progress[1].dates, ["2026-11-13", "2026-11-20", "2026-11-27"]);
  assert.equal(parsed.progress[1].done, false);
  assert.equal(parsed.progress[2].tacticCode, "T1.3");
  assert.deepEqual(parsed.progress[2].dates, ["2026-12-28"]);
});

test("contoh impor valid untuk tanggal mulai di semua hari dalam seminggu", () => {
  for (let offset = 0; offset < 7; offset++) {
    const start = addDays("2026-11-09", offset);
    const today = addDays(start, 49);
    const parsed = parseProgressImport(progressImportExample(start, TACTICS, today), { tactics: TACTICS, today });
    assert.equal(parsed.ok, true, `mulai ${start} hari ini ${today}`);
  }
});

test("impor menolak bagian visi/target/taktik karena rencana sudah ditetapkan di tempat lain", () => {
  for (const heading of ["# VISI", "# TARGET", "# TAKTIK", "# RELASI VISI"]) {
    const parsed = parseProgressImport(`# SIKLUS\nmulai: ${START}\n\n${heading}\nT1.1 = Sesuatu`, {
      tactics: TACTICS,
      today: TODAY,
    });
    assert.equal(parsed.ok, false);
    if (!parsed.ok) assert.match(parsed.error, /Dashboard atau Rencana/);
  }
});

test("parser teks membaca status, catatan, jumlah, rentang, dan status alur", () => {
  const parsed = parseProgressImport(
    `# SIKLUS
mulai: ${START}
nama: Komitmen saya

# PROGRES
T1.1 = 2026-11-09, 2026-11-10 | belum | status: IN_PROGRESS | catatan: Bab 2
T1.1 = 2026-11-11 | DONE
T1.2 = 2026-11-09 s/d 2026-11-20 | selesai | jumlah: 3
T1.3 = 2026-12-28 | selesai
`,
    { tactics: TACTICS, today: TODAY },
  );
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.progress.length, 4);
  assert.equal(parsed.progress[0].done, false);
  assert.equal(parsed.progress[0].workflowStatus, "IN_PROGRESS");
  assert.equal(parsed.progress[0].note, "Bab 2");
  assert.equal(parsed.progress[1].done, true);
  assert.equal(parsed.progress[1].workflowStatus, "DONE");
  assert.equal(parsed.progress[2].fromRange, true);
  assert.deepEqual(parsed.progress[2].dates, ["2026-11-13", "2026-11-20"]);
  assert.equal(parsed.progress[2].count, 3);
});

test("parser form terstruktur menerima baris progres tanpa teks dan memvalidasi jadwal", () => {
  const parsed = parseProgressImportForm(
    {
      startDate: START,
      commitmentName: "Komitmen form",
      rows: [
        { tacticCode: "T1.1", date: "2026-11-09", status: "selesai", note: "Bab 1" },
        { tacticCode: "T1.2", date: "2026-11-13", status: "belum", count: "2", note: "Konsultasi" },
        { tacticCode: "T1.1", date: "2026-11-10", status: "IN_PROGRESS" },
      ],
    },
    { tactics: TACTICS, today: TODAY },
  );
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.cycle.commitmentName, "Komitmen form");
  assert.equal(parsed.progress.length, 3);
  assert.equal(parsed.progress[0].note, "Bab 1");
  assert.equal(parsed.progress[1].done, false);
  assert.equal(parsed.progress[1].count, 2);
  assert.equal(parsed.progress[2].workflowStatus, "IN_PROGRESS");

  const wrongDay = parseProgressImportForm(
    { startDate: START, rows: [{ tacticCode: "T1.2", date: "2026-11-12", status: "selesai" }] },
    { tactics: TACTICS, today: TODAY },
  );
  assert.equal(wrongDay.ok, false);
  if (!wrongDay.ok) assert.match(wrongDay.error, /bukan jadwal T1\.2/);

  const future = parseProgressImportForm(
    { startDate: START, rows: [{ tacticCode: "T1.1", date: "2026-12-29", status: "selesai" }] },
    { tactics: TACTICS, today: TODAY },
  );
  assert.equal(future.ok, false);
  if (!future.ok) assert.match(future.error, /belum tiba/);

  const noRows = parseProgressImportForm({ startDate: START, rows: [] }, { tactics: TACTICS, today: TODAY });
  assert.equal(noRows.ok, true);
  if (noRows.ok) assert.equal(noRows.progress.length, 0);
});

test("impor menolak taktik yang tidak ada di rencana, tanggal masa depan, dan format salah", () => {
  const base = (progress: string) => `# SIKLUS
mulai: ${START}

# PROGRES
${progress}`;

  const unknown = parseProgressImport(base("T9.9 = 2026-11-09 | selesai"), { tactics: TACTICS, today: TODAY });
  assert.equal(unknown.ok, false);
  if (!unknown.ok) assert.match(unknown.error, /tidak ada di rencana/);

  const wrongDay = parseProgressImport(base("T1.2 = 2026-11-12 | selesai"), { tactics: TACTICS, today: TODAY });
  assert.equal(wrongDay.ok, false);
  if (!wrongDay.ok) assert.match(wrongDay.error, /bukan jadwal T1\.2/);

  const future = parseProgressImport(base("T1.1 = 2026-12-29 | selesai"), { tactics: TACTICS, today: TODAY });
  assert.equal(future.ok, false);
  if (!future.ok) assert.match(future.error, /belum tiba/);

  const outsideCycle = parseProgressImport(base("T1.1 = 2026-11-08 | selesai"), { tactics: TACTICS, today: TODAY });
  assert.equal(outsideCycle.ok, false);
  if (!outsideCycle.ok) assert.match(outsideCycle.error, /di luar siklus/);

  const missingStart = parseProgressImport("# PROGRES\nT1.1 = 2026-11-09 | selesai", { tactics: TACTICS, today: TODAY });
  assert.equal(missingStart.ok, false);
  if (!missingStart.ok) assert.match(missingStart.error, /tanggal mulai|SIKLUS/);

  const conflict = parseProgressImport(base("T1.2 = 2026-11-13 | selesai | belum"), { tactics: TACTICS, today: TODAY });
  assert.equal(conflict.ok, false);
  if (!conflict.ok) assert.match(conflict.error, /lebih dari sekali/);

  const badStatus = parseProgressImport(base("T1.2 = 2026-11-13 | status: TERTUNDA"), { tactics: TACTICS, today: TODAY });
  assert.equal(badStatus.ok, false);
  if (!badStatus.ok) assert.match(badStatus.error, /tidak dikenal/);
});


test("contoh impor memuat semua taktik rencana, bukan hanya tiga pertama", () => {
  const many: ProgressImportTactic[] = [
    ...TACTICS,
    { code: "T2.1", title: "Olahraga", schedule_type: "weekdays", weekdays: [1, 3], due_week: null, evidence_type: "check", count_target: null },
    { code: "T2.2", title: "Baca buku", schedule_type: "daily", weekdays: null, due_week: null, evidence_type: "note", count_target: null },
  ];
  const parsed = parseProgressImport(progressImportExample(START, many, TODAY), { tactics: many, today: TODAY });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.deepEqual(
    [...new Set(parsed.progress.map((entry) => entry.tacticCode))],
    ["T1.1", "T1.2", "T1.3", "T2.1", "T2.2"],
  );
});

test("grid impor cepat hanya menghasilkan tanggal terjadwal sampai hari ini", () => {
  const daily = TACTICS[0];
  const weekly = TACTICS[1];
  const due = TACTICS[2];
  assert.equal(progressMatrixOccurrenceDates(daily, START, TODAY).length, 50); // 7 minggu + 1 hari
  assert.equal(progressMatrixOccurrenceDates(daily, START, TODAY).at(-1), TODAY);
  assert.deepEqual(progressMatrixOccurrenceDates(weekly, START, TODAY), [
    "2026-11-13",
    "2026-11-20",
    "2026-11-27",
    "2026-12-04",
    "2026-12-11",
    "2026-12-18",
    "2026-12-25",
  ]);
  assert.deepEqual(progressMatrixOccurrenceDates(due, START, TODAY), ["2026-12-28"]);
  // Setelah tenggat lewat, satu sel memakai akhir minggu tenggat.
  assert.deepEqual(progressMatrixOccurrenceDates(due, START, "2027-01-10"), ["2027-01-03"]);
  assert.deepEqual(progressMatrixOccurrenceDates(due, START, "2026-12-27"), []);
  assert.deepEqual(progressMatrixOccurrenceDates(daily, "2026-12-29", TODAY), []);
  // Periode taktik dihormati: mulai minggu 3.
  const limited = { ...daily, period_start_week: 3, period_end_week: 4 };
  assert.equal(progressMatrixOccurrenceDates(limited, START, TODAY).length, 14);
  assert.equal(progressMatrixOccurrenceDates(limited, START, TODAY)[0], "2026-11-23");
});

test("parser form mengumpulkan semua baris bermasalah sekaligus", () => {
  const parsed = parseProgressImportForm(
    {
      startDate: START,
      rows: [
        { tacticCode: "T1.1", date: "2026-11-09", status: "selesai" },
        { tacticCode: "T1.2", date: "2026-11-12", status: "selesai" },
        { tacticCode: "T9.9", date: "2026-11-13", status: "selesai" },
        { tacticCode: "T1.1", date: "2026-12-29", status: "selesai" },
      ],
    },
    { tactics: TACTICS, today: TODAY },
  );
  assert.equal(parsed.ok, false);
  if (parsed.ok) return;
  assert.match(parsed.error, /Baris 2/);
  assert.equal(parsed.errors?.length, 3);
  assert.deepEqual(
    parsed.errors?.map((issue) => issue.lineNo),
    [2, 3, 4],
  );
  assert.match(parsed.errors![0].message, /bukan jadwal T1\.2/);
  assert.match(parsed.errors![1].message, /tidak ada di rencana/);
  assert.match(parsed.errors![2].message, /belum tiba/);
});
