import { Coins, TriangleAlert } from "lucide-react";
import {
  COMPLETION_COIN_NOTE,
  COMPLETION_COMPLEXITY_WARNING,
  COMPLETION_DECISION_TABLE,
} from "@/lib/completion";

/** Tabel keputusan metode penyelesaian taktik (tampil untuk semua pengguna). */
export function CompletionGuide({ headingLevel = "h2" }: { headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  return (
    <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby="tabel-metode-penyelesaian">
      <div className="grid gap-1">
        <Heading id="tabel-metode-penyelesaian" className="section-title text-base text-pretty sm:text-lg">
          Pilih metode penyelesaian taktik
        </Heading>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          Setiap taktik bisa punya cara berbeda untuk dinyatakan selesai. Bandingkan dulu sebelum memilih agar metodenya jujur dan tetap sanggup
          kamu jalankan.
        </p>
      </div>

      <div className="scrollbar-subtle -mx-1 overflow-x-auto px-1">
        <table className="w-full min-w-[38rem] border-collapse text-left text-sm">
          <caption className="sr-only">Tabel keputusan metode penyelesaian taktik</caption>
          <thead>
            <tr className="border-b border-border text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">
              <th scope="col" className="py-2 pr-4 font-semibold">
                Metode
              </th>
              <th scope="col" className="py-2 pr-4 font-semibold">
                Mengukur selesai?
              </th>
              <th scope="col" className="py-2 font-semibold">
                Fungsi utama
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {COMPLETION_DECISION_TABLE.map((row) => (
              <tr key={row.method} className="align-top">
                <th scope="row" className="py-2.5 pr-4 font-semibold text-foreground">
                  {row.method}
                </th>
                <td className="py-2.5 pr-4 leading-relaxed text-muted-foreground">{row.measures}</td>
                <td className="py-2.5 leading-relaxed text-muted-foreground">{row.purpose}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-2.5">
        <p className="flex items-start gap-2 rounded-xl border border-warning/50 bg-warning/10 p-3 text-sm leading-relaxed">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <span>{COMPLETION_COMPLEXITY_WARNING}</span>
        </p>
        <p className="flex items-start gap-2 rounded-xl border border-border bg-muted/35 p-3 text-sm leading-relaxed text-muted-foreground">
          <Coins className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>{COMPLETION_COIN_NOTE}</span>
        </p>
      </div>
    </section>
  );
}
