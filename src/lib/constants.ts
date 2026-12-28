export const TAGLINE = "Persingkat target tahunanmu menjadi 12 minggu saja.";

// Nilai horizon siklus tetap disimpan untuk label lama di riwayat pengguna.
export const HORIZONS = [
  { value: "1y", label: "1 tahun" },
  { value: "3y", label: "3 tahun" },
  { value: "5y", label: "5 tahun" },
  { value: "10y", label: "10 tahun" },
  { value: "custom", label: "Tanggal sendiri" },
] as const;

export function horizonLabel(value: string | null, until?: string | null): string {
  const found = HORIZONS.find((h) => h.value === value);
  if (value === "custom" && until) return `sampai ${until}`;
  return found ? found.label : "jangka panjang";
}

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
  { slug: "target", label: "Target & Taktik" },
  { slug: "komitmen", label: "Komitmen" },
  { slug: "cara-main", label: "Cara Main" },
  { slug: "paket", label: "Paket" },
  { slug: "mulai", label: "Mulai" },
] as const;

/** Ringkasan cara main yang dibaca dan disetujui sebelum memilih paket. */
export const CARA_MAIN_RULES = [
  {
    title: "Siklus 12 minggu",
    body: "Visi 10 tahun sampai 12 minggu kamu pecah menjadi target terukur dan taktik harian atau mingguan. Skor eksekusi dihitung setiap minggu, bukan dari niat.",
  },
  {
    title: "Paket layanan, bukan perjudian",
    body: "Pembayaran paket adalah biaya layanan Eduvive untuk fasilitas aplikasi. Tidak ada taruhan, undian, atau hadiah berbasis keberuntungan di Eduvive.",
  },
  {
    title: "EV Coin dari taktik selesai",
    body: "Paket Junior dan Senior memberi accumulated coin. Base coin satu taktik = sisa accumulated coin ÷ sisa kemunculan taktik terjadwal mulai hari ini sampai akhir siklus; kemunculan lampau dan taktik yang sudah selesai diabaikan. EV Coin bertambah saat taktik selesai dan dihitung ulang otomatis, sehingga total earned tidak pernah melebihi accumulated coin.",
  },
  {
    title: "Penukaran EV Coin hari Minggu",
    body: "EV Coin bisa ditukar menjadi rupiah setiap hari Minggu pukul 08.00–24.00 waktu setempat. Permintaan diproses admin satu per satu dan tercatat di buku besar.",
  },
  {
    title: "Streak partner dan akuntabilitas",
    body: "Paket Junior dan Senior membuka partnership: undang partner, kirim obrolan dan pengingat secara realtime, dan jaga streak harian. Setiap hari aktif bersama partner menambah streak 1 hari.",
  },
  {
    title: "Tanggung jawab dan data",
    body: "Kamu memegang hasilmu sendiri. Visi, target, taktik, catatan, dan refleksi disimpan terenkripsi; admin hanya melihat metadata yang diperlukan untuk layanan.",
  },
] as const;

// ---------------------------------------------------------------------------
// Komitmen, peta visi, kotak hijau, dan personalisasi (PRD F14-F19)
// ---------------------------------------------------------------------------

/** Masa pematangan visi sebelum "Visi fix" bisa dikunci. */
export const VISION_MATURATION_HOURS = 48;
/** Total detik aktif di pagi hari untuk mendapat kotak hijau hari itu. */
export const CHECKIN_TARGET_SECONDS = 300;
/** Jendela pagi (menit-dalam-hari): 05.00-09.00. */
export const MORNING_START = 5 * 60;
export const MORNING_END = 9 * 60;

export const THEMES = [
  { value: "merah", label: "Merah", color: "#dc2626" },
  { value: "hijau", label: "Hijau", color: "#16a34a" },
  { value: "biru", label: "Biru", color: "#2563eb" },
  { value: "oranye", label: "Oranye", color: "#ea580c" },
] as const;

export const MODES = [
  { value: "system", label: "Ikuti sistem" },
  { value: "light", label: "Terang" },
  { value: "dark", label: "Gelap" },
] as const;

export const ORNAMENTS = [
  { value: "off", label: "Tanpa ornamen" },
  { value: "grid", label: "Garis kotak" },
  { value: "dots", label: "Titik" },
  { value: "garis", label: "Garis miring" },
] as const;

export const AVATAR_PRESETS = [
  { value: "pelajar", label: "Pelajar" },
  { value: "sarjana", label: "Sarjana" },
  { value: "pembaca", label: "Pembaca" },
  { value: "penjelajah", label: "Penjelajah" },
  { value: "penggerak", label: "Penggerak" },
] as const;

export const VISION_HORIZONS = [
  { value: "10y", label: "10 tahun" },
  { value: "5y", label: "5 tahun" },
  { value: "3y", label: "3 tahun" },
  { value: "1y", label: "1 tahun" },
  { value: "12w", label: "12 minggu" },
] as const;

export type VisionHorizon = (typeof VISION_HORIZONS)[number]["value"];

export function cycleHorizonToNode(value: string): VisionHorizon {
  if (value === "1y" || value === "3y" || value === "5y" || value === "10y") return value;
  return "10y";
}

/** Kata motivasi harian yang dikurasi; dipilih deterministik dari tanggal. */
export const DAILY_QUOTES = [
  "Tindakan kecil hari ini mengalahkan rencana besar yang ditunda.",
  "Disiplin adalah memilih apa yang paling penting, lalu mengerjakannya sekarang.",
  "Kamu tidak harus sempurna; kamu hanya harus bergerak setiap hari.",
  "Fokus pada satu taktik yang bisa selesai dalam lima menit ke depan.",
  "Kejujuran pada skor hari ini adalah modal untuk minggu depan.",
  "Ubah tekanan menjadi bahan bakar, bukan alasan untuk berhenti.",
  "Kebiasaan terbentuk dari pengulangan, bukan dari niat.",
  "Selesaikan yang sulit lebih dulu saat tenagamu masih penuh.",
  "Visi yang jelas membuat godaan mudah ditolak.",
  "Hari yang biasa, bila dikerjakan konsisten, menghasilkan hasil luar biasa.",
  "Lawan yang sebenarnya adalah rasa malasmu sendiri, bukan orang lain.",
  "Taruh usahamu di tempat yang bisa kamu kendalikan hari ini.",
  "Satu langkah kecil yang jujur lebih berharga dari sepuluh rencana.",
  "Kegagalan bukan akhir; ia data untuk memperbaiki taktik besok.",
  "Kamu berutang pada dirimu di masa depan untuk menyelesaikan satu hal hari ini.",
  "Jaga janji kecil pada diri sendiri, maka janji besar akan ikut terjaga.",
  "Waktu tidak menunggu semangat; mulailah sebelum semangat datang.",
  "Kemajuan diukur dari apa yang selesai, bukan dari yang dirasakan.",
  "Berhenti membandingkan prosesmu dengan hasil akhir orang lain.",
  "Istirahat yang cukup adalah bagian dari eksekusi yang berkelanjutan.",
  "Hari ini cukup untuk mengalahkan kemarin, tidak perlu mengalahkan semua orang.",
  "Taktik yang terlalu berat perlu dikecilkan, bukan ditinggalkan.",
  "Konsistensi mengalahkan intensitas yang hanya bertahan sehari.",
  "Ubah rasa takut kehilangan menjadi alasan untuk menyelesaikan.",
  "Catat, centang, dan lanjut. Itu cara menjaga komitmen tetap hidup.",
  "Tidak ada hari yang sia-sia selama kamu mencatat dan belajar darinya.",
  "Pilih satu prioritas, selesaikan, baru lanjut ke berikutnya.",
  "Orang yang tumbuh adalah orang yang mau mengevaluasi dirinya jujur.",
  "Bersyukurlah pada kesempatan hari ini untuk mencoba lagi.",
  "Satu taktik yang selesai hari ini adalah satu utang masa depan yang lunas.",
  "Komitmen diuji justru pada hari ketika kamu paling tidak ingin bergerak.",
] as const;

export function dailyQuote(date: string): string {
  let sum = 0;
  for (const ch of date) sum = (sum * 31 + ch.charCodeAt(0)) % 100000;
  return DAILY_QUOTES[sum % DAILY_QUOTES.length];
}

export const SUGGESTED_MEETING_TEXT =
  "Pertemuan pertanggungjawaban santai: sharing kemajuan, saling menguatkan, dan saling mengingatkan target 12 minggu.";
