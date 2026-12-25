import { cn } from "@/lib/utils";

export type MetricTrendPoint = { value: number; label?: string };

function fmt(value: number) {
  return Number.isInteger(value) ? value.toLocaleString("id-ID") : value.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

/** Grafik garis kecil riwayat metrik satu target; angka selalu tersedia untuk pembaca layar. */
export function MetricTrend({
  points,
  unit,
  target,
  title,
  className,
}: {
  points: MetricTrendPoint[];
  unit?: string | null;
  target?: number | null;
  title: string;
  className?: string;
}) {
  // Buang titik berurutan yang nilainya sama agar tren tidak datar palsu.
  const deduped = points.filter((p, i) => i === 0 || p.value !== points[i - 1].value);
  if (!deduped.length) return null;
  const latest = deduped[deduped.length - 1]!;
  const first = deduped[0]!;
  const values = deduped.map((p) => p.value);
  if (target !== null && target !== undefined) values.push(target);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const width = 260;
  const height = 72;
  const padX = 10;
  const padY = 12;
  const x = (i: number) => (deduped.length === 1 ? width / 2 : padX + (i * (width - padX * 2)) / (deduped.length - 1));
  const y = (v: number) => padY + (1 - (v - min) / span) * (height - padY * 2);
  const path = deduped.map((p, i) => `${i === 0 ? "M" : "L"} ${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(" ");
  const targetY = target !== null && target !== undefined ? y(target) : null;
  const delta = latest.value - first.value;
  return (
    <figure className={cn("grid gap-1.5", className)}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 text-[11px] text-muted-foreground">
        <span>Riwayat perkembangan{unit ? ` (${unit})` : ""}</span>
        <span className="tabular">
          {deduped.length > 1 ? (
            <>
              {fmt(first.value)} → <strong className="font-semibold text-foreground">{fmt(latest.value)}</strong>
              <span className={delta > 0 ? "text-success" : delta < 0 ? "text-destructive" : ""}>
                {" "}
                ({delta > 0 ? "+" : delta < 0 ? "−" : ""}
                {fmt(Math.abs(delta))})
              </span>
            </>
          ) : (
            <strong className="font-semibold text-foreground">{fmt(latest.value)}</strong>
          )}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-16 w-full overflow-visible"
        role="img"
        aria-label={`Tren metrik ${title}: awal ${fmt(first.value)}, terbaru ${fmt(latest.value)}${unit ? ` ${unit}` : ""}${target !== null && target !== undefined ? `, target ${fmt(target)}` : ""}`}
      >
        {targetY !== null ? (
          <>
            <line x1={0} x2={width} y1={targetY} y2={targetY} stroke="var(--border)" strokeDasharray="4 4" strokeWidth="1" />
            <text x={width} y={targetY - 4} textAnchor="end" fontSize="9" fill="var(--muted-foreground)">
              Target {fmt(target!)}
            </text>
          </>
        ) : null}
        {deduped.length > 1 ? (
          <path d={path} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        ) : null}
        {deduped.map((p, i) => (
          <circle
            key={`${p.value}-${i}`}
            cx={x(i)}
            cy={y(p.value)}
            r={i === deduped.length - 1 ? 3.2 : 2.2}
            fill={i === deduped.length - 1 ? "var(--primary)" : "var(--card)"}
            stroke="var(--primary)"
            strokeWidth="1.5"
          >
            <title>
              {p.label ? `${p.label}: ` : ""}
              {fmt(p.value)} {unit ?? ""}
            </title>
          </circle>
        ))}
      </svg>
      <table className="sr-only">
        <caption>Riwayat metrik {title}</caption>
        <thead>
          <tr>
            <th scope="col">Waktu</th>
            <th scope="col">Nilai{unit ? ` (${unit})` : ""}</th>
          </tr>
        </thead>
        <tbody>
          {deduped.map((p, i) => (
            <tr key={`${p.value}-${i}`}>
              <td>{p.label ?? `Pembaruan ${i + 1}`}</td>
              <td>{fmt(p.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
