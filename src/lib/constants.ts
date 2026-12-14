export const TAGLINE = "Persingkat target tahunanmu menjadi 12 minggu saja.";

export const HORIZONS = [
  { value: "1y", label: "1 tahun", hint: "Satu tahun ke depan" },
  { value: "3y", label: "3 tahun", hint: "Lulus, kerja pertama, proyek besar" },
  { value: "5y", label: "5 tahun", hint: "Arah hidup dan karier" },
  { value: "10y", label: "10 tahun", hint: "Gambaran besar" },
  { value: "custom", label: "Tanggal sendiri", hint: "Pilih tanggal" },
] as const;

export type HorizonValue = (typeof HORIZONS)[number]["value"];

export function horizonLabel(value: string | null, until?: string | null): string {
  const found = HORIZONS.find((h) => h.value === value);
  if (value === "custom" && until) return `sampai ${until}`;
  return found ? found.label : "jangka panjang";
}

export const LIFE_AREAS = [
  "Studi/Karier",
  "Kesehatan",
  "Relasi & Keluarga",
  "Keuangan",
  "Spiritual",
  "Pengembangan Diri",
  "Kontribusi/Komunitas",
] as const;

/** Prompt pemancing visi (PRD F2.3). {h} = horizon, {a} = area. */
export const VISION_PROMPTS = [
  "Bayangkan {h} dari sekarang. Seperti apa hari biasamu di area {a}?",
  "Kalau kamu yakin tidak akan gagal, apa yang akan kamu kejar di area {a}?",
  "Siapa yang paling merasakan perubahan jika area {a} berhasil, dan apa yang mereka katakan tentangmu?",
  "Tulis surat singkat dari dirimu {h} lagi kepada dirimu hari ini, tentang {a}.",
];

export const VISION_EXAMPLES = [
  { area: "Studi/Karier", long: "Saya punya software CAD gratis dan legal yang dipakai siswa SMK di sekolah saya dan sekolah lain.", short: "NusantaraCAD versi pertama selesai dan dicoba 5 teman." },
  { area: "Kesehatan", long: "Badan saya cukup kuat dan berwibawa untuk memimpin tim.", short: "Berat naik 6 kg, BMI 17." },
  { area: "Keuangan", long: "Saya punya pendapatan pasif dari trading dengan fundamental yang baik.", short: "Paham dasar akuntansi dan ekonomi, latihan trading di akun demo." },
];

/** Sembilan pertanyaan derajat kepemilikan, dikutip dari buku hlm. 117 (PRD F3). */
export const OWNERSHIP_QUESTIONS = [
  "Kenapa elemen-elemen dari visi Anda begitu penting?",
  "Apa yang akan sanggup Anda lakukan jika berhasil mencapai visi Anda, yang saat ini tidak dapat dilakukan?",
  "Apa yang akan menjadi berbeda bagi Anda, keluarga, teman, teman sepermainan, klien, dan komunitas Anda, jika Anda mencapai target tersebut?",
  "Apakah Anda bersedia berkomitmen pada tindakan-tindakan yang diperlukan untuk mencapai visi Anda?",
  "Dengan siapa Anda berbagi visi?",
  "Seberapa sering Anda melihat pada visi Anda sejak menulisnya?",
  "Tindakan-tindakan seperti apa yang harus Anda lakukan untuk membuat kemajuan menuju visi Anda dan mencapai target 12 minggu Anda?",
  "Risiko-risiko atau penghalang-penghalang apa yang mungkin menghalangi Anda dalam mencapai visi dan target-target Anda?",
  "Bagaimana saya dapat mendukung dan membantu Anda meraih target-target dan visi Anda?",
];

/** Pertanyaan yang wajib dijawab minimal satu kalimat (PRD F3.6). */
export const REQUIRED_OWNERSHIP = [1, 2, 3, 7, 8];

export const ACCOUNTABILITY_SUGGESTIONS = [
  "Menghapus aplikasi yang paling sering mengalihkan perhatian.",
  "Membatasi waktu layar ponsel.",
  "Menempel rencana 12 minggu di meja belajar.",
  "Melapor progres setiap minggu ke partner.",
  "Membuat model minggu kerja dan deadline mingguan.",
];

export const COMMITMENT_PROMISES = [
  "Saya akan mencatat kemajuan taktik saya setiap hari.",
  "Saya akan menghitung skor dan menulis refleksi setiap minggu.",
  "Saya memiliki hasil saya sendiri; saya tidak menyalahkan keadaan.",
];

export const WEEKDAY_LABELS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
export const WEEKDAY_SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export const TIMEZONES = [
  { value: "Asia/Jakarta", label: "WIB (Jakarta)" },
  { value: "Asia/Makassar", label: "WITA (Makassar)" },
  { value: "Asia/Jayapura", label: "WIT (Jayapura)" },
];

export const WIZARD_STEPS = [
  { slug: "visi", label: "Visi" },
  { slug: "kepemilikan", label: "Kepemilikan" },
  { slug: "target", label: "Target" },
  { slug: "taktik", label: "Taktik" },
  { slug: "komitmen", label: "Komitmen" },
] as const;
