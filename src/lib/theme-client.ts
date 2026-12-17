import type { ModeValue, OrnamentValue, ThemeValue } from "@/lib/theme";

/** Terapkan atribut tema ke <html> tanpa reload, untuk pratinjau dan setelah menyimpan. */
export function setDocumentTheme({ theme, mode, ornament }: { theme: ThemeValue; mode: ModeValue; ornament: OrnamentValue }) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  if (mode === "system") delete root.dataset.mode;
  else root.dataset.mode = mode;
  if (ornament === "off") delete root.dataset.ornament;
  else root.dataset.ornament = ornament;
}
