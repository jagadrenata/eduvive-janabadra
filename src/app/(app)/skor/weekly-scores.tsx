"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { ScoreBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { WEEKDAY_LABELS } from "@/lib/constants";
import { formatDate, isoWeekday } from "@/lib/schedule";
import type { DailyScore } from "@/lib/progress";
import { cn } from "@/lib/utils";

export type WeekScoreRow = {
  week: number;
  planned: number;
  completed: number;
  score: number | null;
  reviewed: boolean;
  reached: boolean;
  range: { start: string; end: string };
  days: DailyScore[];
};

function DailyList({ id, title, days, today }: { id: string; title: string; days: DailyScore[]; today: string }) {
  return (
    <div id={id} className="grid gap-2.5 rounded-xl border border-border/70 bg-muted/20 p-3">
      <p className="text-xs leading-relaxed text-muted-foreground">
        {title} dihitung dari taktik harian dan taktik hari tertentu. Taktik bertenggat mingguan dihitung pada skor mingguan.
      </p>
      <ul className="grid gap-1.5" aria-label={title}>
        {days.map((day) => {
          const future = day.date > today;
          return (
            <li
              key={day.date}
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-border bg-card px-3 py-2 text-sm"
            >
              <div className="grid gap-0.5">
                <span className="font-medium">
                  {WEEKDAY_LABELS[isoWeekday(day.date) - 1]}, {formatDate(day.date)}
                </span>
                {future ? (
                  <span className="text-xs text-muted-foreground">Belum tiba</span>
                ) : day.planned ? (
                  <span className="text-xs text-muted-foreground tabular">
                    {day.completed} dari {day.planned} taktik selesai
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">Tidak ada taktik terjadwal</span>
                )}
              </div>
              {future ? (
                <span className="text-xs text-muted-foreground">–</span>
              ) : day.planned ? (
                <ScoreBadge score={day.score} />
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function WeeklyScores({ rows, current, today }: { rows: WeekScoreRow[]; current: number; today: string }) {
  const [openWeek, setOpenWeek] = useState<number | null>(null);
  const toggle = (week: number) => setOpenWeek((currentOpen) => (currentOpen === week ? null : week));

  return (
    <>
      {/* Mobile: kartu per minggu agar tidak perlu menggeser tabel lebar. */}
      <ol className="grid gap-2 sm:hidden" aria-label="Rincian skor per minggu">
        {rows.map((row) => {
          const open = openWeek === row.week;
          const listId = `daily-mobile-${row.week}`;
          return (
            <li
              key={row.week}
              aria-current={row.week === current ? "true" : undefined}
              className="surface grid gap-3 rounded-2xl p-4 data-[current]:border-primary/40"
              data-current={row.week === current ? "" : undefined}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="grid gap-0.5">
                  <p className="text-sm font-semibold">
                    Minggu {row.week}
                    {row.week === current ? (
                      <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">Berjalan</span>
                    ) : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(row.range.start)} – {formatDate(row.range.end)}
                  </p>
                </div>
                {row.reached ? (
                  <ScoreBadge score={row.score} />
                ) : (
                  <span className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs text-muted-foreground">Belum tiba</span>
                )}
              </div>
              {row.reached ? (
                <div className="grid gap-3 border-t border-border/60 pt-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs text-muted-foreground tabular">
                      <strong className="font-semibold text-foreground">{row.completed}</strong> dari {row.planned} taktik selesai
                    </p>
                    <Link
                      href={`/skor?minggu=${row.week}#refleksi`}
                      className="inline-flex min-h-10 items-center rounded-lg px-2 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
                    >
                      {row.reviewed ? "Lihat refleksi" : "Tulis refleksi"}
                    </Link>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full justify-between"
                    aria-expanded={open}
                    aria-controls={listId}
                    onClick={() => toggle(row.week)}
                  >
                    Skor harian
                    <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
                  </Button>
                  {open ? <DailyList id={listId} title={`Skor harian minggu ${row.week}`} days={row.days} today={today} /> : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      {/* Tablet & desktop: tabel ringkas dengan dropdown rincian harian per minggu. */}
      <div className="surface hidden overflow-hidden rounded-2xl sm:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead scope="col">Minggu</TableHead>
              <TableHead scope="col">Tanggal</TableHead>
              <TableHead scope="col" className="text-right">Terjadwal</TableHead>
              <TableHead scope="col" className="text-right">Selesai</TableHead>
              <TableHead scope="col">Skor</TableHead>
              <TableHead scope="col">Harian</TableHead>
              <TableHead scope="col">Refleksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const open = openWeek === row.week;
              const listId = `daily-desktop-${row.week}`;
              return (
                <Fragment key={row.week}>
                  <TableRow
                    aria-current={row.week === current ? "true" : undefined}
                    className={row.week === current ? "bg-primary/5 hover:bg-primary/8" : undefined}
                  >
                    <TableCell className="font-semibold tabular">
                      {row.week}
                      {row.week === current ? (
                        <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">Berjalan</span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(row.range.start)} – {formatDate(row.range.end)}
                    </TableCell>
                    <TableCell className="text-right tabular">{row.reached ? row.planned : "–"}</TableCell>
                    <TableCell className="text-right tabular">{row.reached ? row.completed : "–"}</TableCell>
                    <TableCell>{row.reached ? <ScoreBadge score={row.score} /> : <span className="text-muted-foreground">–</span>}</TableCell>
                    <TableCell>
                      {row.reached ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-expanded={open}
                          aria-controls={listId}
                          onClick={() => toggle(row.week)}
                          className="-ml-2"
                        >
                          Rincian
                          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
                        </Button>
                      ) : (
                        <span className="text-muted-foreground">–</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {row.reached ? (
                        <Link href={`/skor?minggu=${row.week}#refleksi`} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
                          {row.reviewed ? "Lihat" : "Tulis"}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">–</span>
                      )}
                    </TableCell>
                  </TableRow>
                  {open ? (
                    <TableRow className="bg-muted/20 hover:bg-muted/20">
                      <TableCell colSpan={7} className="w-full whitespace-normal py-3 align-top">
                        <DailyList id={listId} title={`Skor harian minggu ${row.week}`} days={row.days} today={today} />
                      </TableCell>
                    </TableRow>
                  ) : null}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
