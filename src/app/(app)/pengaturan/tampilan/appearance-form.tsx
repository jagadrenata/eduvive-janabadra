"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, Palette, Save, Sprout } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScoreBadge } from "@/components/common";
import { AVATAR_PRESETS, MODES, ORNAMENTS, THEMES } from "@/lib/constants";
import { countAppearanceCustomizations } from "@/lib/packages";
import { setDocumentTheme } from "@/lib/theme-client";
import type { Preferences } from "@/lib/preferences";
import { savePreferences } from "./actions";

export function AppearanceForm({
  initial,
  hasPhoto = false,
  limit = 1,
  packageName = "Free",
}: {
  initial: Preferences;
  hasPhoto?: boolean;
  limit?: number;
  packageName?: string;
}) {
  const [theme, setTheme] = useState(initial.theme);
  const [mode, setMode] = useState(initial.mode);
  const [ornament, setOrnament] = useState(initial.ornament);
  const [dailyQuote, setDailyQuote] = useState(initial.daily_quote);
  const [avatar, setAvatar] = useState<string | null>(initial.avatar);
  const [pending, startTransition] = useTransition();
  const used = countAppearanceCustomizations({ theme, mode, ornament, daily_quote: dailyQuote, avatar, hasPhoto });
  const overLimit = used > limit;

  function preview(next: Partial<{ theme: typeof theme; mode: typeof mode; ornament: typeof ornament }>) {
    const t = next.theme ?? theme;
    const m = next.mode ?? mode;
    const o = next.ornament ?? ornament;
    setDocumentTheme({ theme: t, mode: m, ornament: o });
  }

  function save() {
    startTransition(async () => {
      const result = await savePreferences({ theme, mode, ornament, daily_quote: dailyQuote, avatar });
      if (result.ok) {
        setDocumentTheme({ theme: result.preferences.theme, mode: result.preferences.mode, ornament: result.preferences.ornament });
        toast.success("Tampilan tersimpan.");
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <form
      className="grid gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby="warna">
        <div className="grid gap-1.5">
          <h2 id="warna" className="section-title flex items-center gap-2.5 text-lg">
            <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
              <Palette className="size-4" aria-hidden />
            </span>
            Warna utama
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">Mengganti warna tombol dan aksen. Warna status skor tetap hijau, kuning, dan merah dengan label teks.</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {THEMES.map((t) => (
            <label
              key={t.value}
              className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-border bg-card p-3 text-sm transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50 has-[:checked]:border-primary has-[:checked]:bg-primary/5"
            >
              <input
                type="radio"
                name="theme"
                value={t.value}
                checked={theme === t.value}
                onChange={() => {
                  setTheme(t.value);
                  preview({ theme: t.value });
                }}
                className="sr-only"
              />
              <span aria-hidden className="size-6 shrink-0 rounded-full border" style={{ backgroundColor: t.color }} />
              <span className="font-medium">{t.label}</span>
              {theme === t.value ? <Check className="ml-auto size-4 text-primary" aria-hidden /> : null}
            </label>
          ))}
        </div>
      </section>

      <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby="mode">
        <h2 id="mode" className="section-title text-lg">
          Mode terang / gelap
        </h2>
        <div className="grid gap-2 sm:grid-cols-3">
          {MODES.map((m) => (
            <label
              key={m.value}
              className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-border bg-card p-3 text-sm transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50 has-[:checked]:border-primary has-[:checked]:bg-primary/5"
            >
              <input
                type="radio"
                name="mode"
                value={m.value}
                checked={mode === m.value}
                onChange={() => {
                  setMode(m.value);
                  preview({ mode: m.value });
                }}
                className="sr-only"
              />
              <span className="font-medium">{m.label}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby="ornamen">
        <div className="grid gap-1.5">
          <h2 id="ornamen" className="section-title flex items-center gap-2.5 text-lg">
            <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
              <Sprout className="size-4" aria-hidden />
            </span>
            Ornamen hiasan
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">Pola datar berulang dengan kontras rendah, bukan gradasi. Bisa dimatikan kapan saja.</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ORNAMENTS.map((o) => (
            <label
              key={o.value}
              className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-border bg-card p-3 text-sm transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50 has-[:checked]:border-primary has-[:checked]:bg-primary/5"
            >
              <input
                type="radio"
                name="ornament"
                value={o.value}
                checked={ornament === o.value}
                onChange={() => {
                  setOrnament(o.value);
                  preview({ ornament: o.value });
                }}
                className="sr-only"
              />
              <span className="font-medium">{o.label}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby="karakter">
        <div className="grid gap-1.5">
          <h2 id="karakter" className="section-title text-lg">
            Karakter profil
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">Tampil di navbar bila kamu tidak memakai foto profil. Foto bisa diubah di halaman Profil.</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {AVATAR_PRESETS.map((a) => (
            <label
              key={a.value}
              className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-border bg-card p-3 text-sm transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50 has-[:checked]:border-primary has-[:checked]:bg-primary/5"
            >
              <input type="radio" name="avatar" checked={avatar === a.value} onChange={() => setAvatar(a.value)} className="sr-only" />
              <span className="font-medium">{a.label}</span>
            </label>
          ))}
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
            <input type="radio" name="avatar" checked={avatar === null} onChange={() => setAvatar(null)} className="sr-only" />
            <span className="font-medium">Inisial saja</span>
          </label>
        </div>
      </section>

      <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <Checkbox id="daily_quote" checked={dailyQuote} onCheckedChange={(v) => setDailyQuote(v === true)} className="mt-0.5" />
          <div className="grid gap-0.5">
            <Label htmlFor="daily_quote">Tampilkan kata motivasi harian di dashboard</Label>
            <p className="text-sm text-muted-foreground">Kata motivasi berasal dari daftar kurasi internal, tanpa API pihak ketiga.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background p-4">
          <span className="text-sm font-medium">Pratinjau:</span>
          <Button type="button" size="sm">
            Tombol utama
          </Button>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Contoh skor:</span>
            <ScoreBadge score={92} />
            <ScoreBadge score={76} />
            <ScoreBadge score={55} />
          </div>
        </div>
      </section>

      <p
        role="status"
        className={`rounded-2xl border p-3.5 text-sm leading-relaxed ${
          overLimit ? "border-destructive/35 bg-destructive/5 text-destructive" : "border-border bg-muted/30 text-muted-foreground"
        }`}
      >
        {used}/{limit} pengaturan tampilan dipakai pada paket {packageName}.
        {overLimit ? " Kurangi perubahan yang berbeda dari default atau upgrade paket di halaman Paket layanan." : " Nilai default tidak dihitung."}
      </p>

      <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-10 flex items-center justify-end rounded-2xl border border-border bg-card/95 p-3 shadow-lg backdrop-blur md:bottom-4">
        <Button type="submit" size="lg" className="max-sm:w-full" disabled={pending || overLimit}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
          {pending ? "Menyimpan…" : "Simpan tampilan"}
        </Button>
      </div>
    </form>
  );
}
