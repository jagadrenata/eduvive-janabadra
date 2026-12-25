import { TARGET_SCORE, scoreStatus, type WeekScore } from "@/lib/schedule";

const FILL = { baik: "var(--success)", cukup: "var(--warning)", kurang: "var(--destructive)" } as const;

/** Grafik skor minggu 1–12 dengan garis acuan 85%. Angka selalu tercetak, warna hanya penegas. */
export function WeekChart({ scores, currentWeek, titleId = "week-chart-title" }: { scores: WeekScore[]; currentWeek: number; titleId?: string }) {
  const width = 600;
  const height = 220;
  const top = 24;
  const bottom = 28;
  const left = 32;
  const plotH = height - top - bottom;
  const slot = (width - left) / scores.length;
  const barW = Math.min(28, slot * 0.6);
  const y = (v: number) => top + plotH - (v / 100) * plotH;

  return (
    <figure className="grid gap-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-labelledby={titleId}>
        <title id={titleId}>{`Skor eksekusi minggu 1 sampai 12 dengan target ${TARGET_SCORE} persen`}</title>
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line x1={left} x2={width} y1={y(v)} y2={y(v)} stroke="var(--border)" />
            <text x={left - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--muted-foreground)">
              {v}
            </text>
          </g>
        ))}
        <line x1={left} x2={width} y1={y(TARGET_SCORE)} y2={y(TARGET_SCORE)} stroke="var(--primary)" strokeDasharray="5 4" strokeWidth="1.5" />
        <text x={width - 4} y={y(TARGET_SCORE) - 6} textAnchor="end" fontSize="11" fill="var(--primary)" fontWeight="600">
          Target {TARGET_SCORE}%
        </text>
        {scores.map((s, i) => {
          const cx = left + slot * i + slot / 2;
          const isCurrent = s.week === currentWeek;
          return (
            <g key={s.week}>
              {s.score !== null ? (
                <>
                  <rect
                    x={cx - barW / 2}
                    y={y(s.score)}
                    width={barW}
                    height={Math.max(2, y(0) - y(s.score))}
                    rx="3"
                    fill={FILL[scoreStatus(s.score)]}
                    fillOpacity={isCurrent ? 0.55 : 0.9}
                  />
                  <text x={cx} y={y(s.score) - 6} textAnchor="middle" fontSize="11" fill="var(--foreground)" className="tabular">
                    {s.score}
                  </text>
                </>
              ) : null}
              <text
                x={cx}
                y={height - 8}
                textAnchor="middle"
                fontSize="11"
                fill={isCurrent ? "var(--foreground)" : "var(--muted-foreground)"}
                fontWeight={isCurrent ? 600 : 400}
              >
                M{s.week}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="text-xs text-muted-foreground">
        Batang minggu berjalan lebih pucat karena minggunya belum selesai. Hijau ≥ 85%, kuning 70–84%, merah tua &lt; 70%.
      </figcaption>
      <table className="sr-only">
        <caption>Skor eksekusi per minggu</caption>
        <thead>
          <tr>
            <th scope="col">Minggu</th>
            <th scope="col">Skor</th>
          </tr>
        </thead>
        <tbody>
          {scores.map((s) => (
            <tr key={s.week}>
              <td>{s.week}</td>
              <td>{s.score === null ? "Belum ada" : `${s.score}%`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
