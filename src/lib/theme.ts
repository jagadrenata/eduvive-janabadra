/** Nama cookie tampilan (PRD F17.3): dibaca root layout sebelum render pertama. */
export const THEME_COOKIE = "ev_theme";
export const MODE_COOKIE = "ev_mode";
export const ORNAMENT_COOKIE = "ev_ornament";

export const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const THEME_VALUES = ["merah", "hijau", "biru", "oranye"] as const;
export const MODE_VALUES = ["system", "light", "dark"] as const;
export const ORNAMENT_VALUES = ["off", "grid", "dots", "garis"] as const;

export type ThemeValue = (typeof THEME_VALUES)[number];

/** Warna tema untuk manifest PWA dan `<meta name="theme-color">`. */
export const THEME_HEX: Record<ThemeValue, string> = {
  merah: "#dc2626",
  hijau: "#15803d",
  biru: "#2563eb",
  oranye: "#ea580c",
};
export type ModeValue = (typeof MODE_VALUES)[number];
export type OrnamentValue = (typeof ORNAMENT_VALUES)[number];

export function parseTheme(value: string | undefined): ThemeValue {
  return (THEME_VALUES as readonly string[]).includes(value ?? "") ? (value as ThemeValue) : "merah";
}

export function parseMode(value: string | undefined): ModeValue {
  return (MODE_VALUES as readonly string[]).includes(value ?? "") ? (value as ModeValue) : "system";
}

export function parseOrnament(value: string | undefined): OrnamentValue {
  return (ORNAMENT_VALUES as readonly string[]).includes(value ?? "") ? (value as OrnamentValue) : "off";
}
