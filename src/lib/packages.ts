/**
 * Aturan murni paket layanan, EV Coin, dan batas tampilan.
 * File ini aman diimpor klien maupun server.
 */

export type PackageCode = "free" | "junior" | "senior";

export type PackageDef = {
  code: PackageCode;
  name: string;
  price: number;
  accumulatedCoin: number;
  appearanceLimit: number;
  partnership: boolean;
  mentoring: boolean;
  aiReminder: boolean;
  aiScoring: boolean;
  tagline: string;
};

export const PACKAGE_CODES: readonly PackageCode[] = ["free", "junior", "senior"] as const;

export const PACKAGE_CATALOG: Record<PackageCode, PackageDef> = {
  free: {
    code: "free",
    name: "Free",
    price: 0,
    accumulatedCoin: 0,
    appearanceLimit: 1,
    partnership: false,
    mentoring: false,
    aiReminder: false,
    aiScoring: false,
    tagline: "Mulai disiplin dengan visi, target, taktik, dan eksekusi harian.",
  },
  junior: {
    code: "junior",
    name: "Junior",
    price: 90_000,
    accumulatedCoin: 90_000,
    appearanceLimit: 3,
    partnership: true,
    mentoring: true,
    aiReminder: false,
    aiScoring: false,
    tagline: "Partner akuntabilitas, 3 pengaturan tampilan, dan mentoring dasar admin.",
  },
  senior: {
    code: "senior",
    name: "Senior",
    price: 180_000,
    accumulatedCoin: 180_000,
    appearanceLimit: 6,
    partnership: true,
    mentoring: true,
    aiReminder: true,
    aiScoring: true,
    tagline: "Semua fitur Junior ditambah pengingat cerdas, skor AI, dan 6 pengaturan tampilan.",
  },
};

export const DEFAULT_PACKAGE_CODE: PackageCode = "free";

export function isPackageCode(value: unknown): value is PackageCode {
  return value === "free" || value === "junior" || value === "senior";
}

export function getPackageDef(code: string | null | undefined): PackageDef {
  return PACKAGE_CATALOG[isPackageCode(code) ? code : DEFAULT_PACKAGE_CODE];
}

export function packageRank(code: string | null | undefined): number {
  return PACKAGE_CODES.indexOf(getPackageDef(code).code);
}

/**
 * Base coin satu kemunculan taktik = sisa accumulated coin dibagi sisa
 * kemunculan taktik terjadwal yang tersisa mulai hari ini sampai akhir siklus
 * (kemunculan lampau dan taktik yang sudah selesai diabaikan). Dibulatkan ke
 * bawah agar totalnya tidak melebihi accumulated coin.
 */
export function baseCoinFromPool(remainingPool: number, remainingOccurrences: number): number {
  if (!Number.isFinite(remainingPool) || !Number.isFinite(remainingOccurrences)) return 0;
  const pool = Math.floor(Math.max(0, remainingPool));
  const occurrences = Math.floor(remainingOccurrences);
  if (pool <= 0 || occurrences <= 0) return 0;
  // Sama dengan SQL: minimal 1 EV Coin selama pool masih positif, agar total
  // yang terkumpul tetap bisa mencapai accumulated coin walau pembagian habis.
  return Math.min(pool, Math.max(1, Math.floor(pool / occurrences)));
}

/** Bentuk ringkas bila seluruh accumulated coin masih menjadi pool (belum ada reward). */
export function baseCoinPerTactic(accumulatedCoin: number, remainingOccurrences: number): number {
  return baseCoinFromPool(accumulatedCoin, remainingOccurrences);
}

/** Penukaran EV Coin hanya hari Minggu pukul 08.00–24.00 waktu setempat. */
export function evCoinWithdrawalWindow(isoWeekday: number, minutes: number): { allowed: boolean; reason: string | null } {
  const reason = "Penukaran EV Coin hanya bisa dilakukan hari Minggu pukul 08.00–24.00 waktu setempat.";
  if (isoWeekday !== 7) return { allowed: false, reason };
  if (!Number.isFinite(minutes) || minutes < 8 * 60 || minutes >= 24 * 60) return { allowed: false, reason };
  return { allowed: true, reason: null };
}

/** Kurs tampilan 1 EV Coin = Rp1 untuk penukaran rupiah. */
export const EV_COIN_RUPIAH_RATE = 1;

export function evCoinToRupiah(coin: number): number {
  return Math.max(0, Math.floor(Number(coin) || 0)) * EV_COIN_RUPIAH_RATE;
}

export function formatEvCoin(coin: number): string {
  return `${Math.max(0, Math.floor(Number(coin) || 0)).toLocaleString("id-ID")} EV Coin`;
}

/**
 * Enam pengaturan tampilan yang bisa dikustomisasi: warna, mode, ornamen,
 * karakter profil, kutipan harian, dan foto profil. Nilai default tidak
 * dihitung; paket menentukan berapa banyak yang boleh berbeda dari default.
 */
export type AppearanceInput = {
  theme: string;
  mode: string;
  ornament: string;
  avatar: string | null;
  daily_quote: boolean;
  hasPhoto?: boolean;
};

export const APPEARANCE_CUSTOMIZATION_TOTAL = 6;

export function countAppearanceCustomizations(input: AppearanceInput): number {
  let count = 0;
  if (input.theme !== "merah") count += 1;
  if (input.mode !== "system") count += 1;
  if (input.ornament !== "off") count += 1;
  if (input.avatar !== null) count += 1;
  if (input.daily_quote === false) count += 1;
  if (input.hasPhoto) count += 1;
  return count;
}

export function appearanceLimitReason(limit: number, nextCount: number, packageName = ""): string | null {
  if (nextCount <= limit) return null;
  const label = packageName ? `Paket ${packageName}` : "Paketmu";
  return `${label} hanya mendukung ${limit} pengaturan tampilan dari default. Upgrade paket di halaman Dompet untuk membuka lebih banyak.`;
}

export type PackagePaymentState = {
  ok?: boolean;
  error?: string;
  message?: string;
  redirectUrl?: string;
  settled?: boolean;
  expired?: boolean;
  createdQris?: boolean;
};

export type PaymentMethod = "midtrans" | "qris_static";

export type PendingPackagePayment = {
  id: string;
  package_code: PackageCode;
  amount: number;
  midtrans_order_id: string | null;
  redirect_url: string | null;
  payment_method: PaymentMethod;
  proof_path: string | null;
  proof_name: string | null;
  qris_submitted_at: string | null;
  created_at?: string;
};

/** Daftar fitur paket untuk ditampilkan di kartu paket. */
export function packageFeatureList(def: PackageDef): string[] {
  const features: string[] = ["Visi, target, dan taktik 12 minggu", "Eksekusi taktik harian"];
  if (def.accumulatedCoin > 0) features.push(`Accumulated coin ${def.accumulatedCoin.toLocaleString("id-ID")} EV Coin`);
  features.push(def.appearanceLimit > 1 ? `${def.appearanceLimit} pengaturan tampilan` : "Tampilan dasar");
  if (def.partnership) features.push("Partner, obrolan, pengingat, dan streak realtime");
  if (def.mentoring) features.push("Mentoring dasar dari admin");
  if (def.aiReminder) features.push("Pengingat cerdas harian");
  if (def.aiScoring) features.push("Skor dan rekomendasi AI");
  if (!def.partnership) features.push("Tanpa partnership");
  return features;
}
