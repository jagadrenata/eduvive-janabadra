import type { Metadata } from "next";
import Link from "next/link";
import { Eye, Handshake, ListChecks, Network, Plus, Printer, Target } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { loadPlan, requireActiveCycle, requireUser, type Tactic } from "@/lib/data";
import { WEEKDAY_SHORT, horizonLabel, OWNERSHIP_QUESTIONS } from "@/lib/constants";
import { formatDate, weeklyLoad } from "@/lib/schedule";

export const metadata: Metadata = { title: "Rencana" };

function scheduleLabel(t: Tactic) {
  const when =
    t.schedule_type === "daily"
      ? "Setiap hari"
      : t.schedule_type === "weekdays"
        ? `Setiap ${(t.weekdays ?? []).map((d) => WEEKDAY_SHORT[d - 1]).join(", ")}`
        : `Paling lambat minggu ke-${t.due_week}`;
  const evidence = t.evidence_type === "count" ? ` · hitungan ${t.count_target} kali` : t.evidence_type === "note" ? " · dengan catatan" : "";
  return when + evidence;
}

function SectionTitle({ icon: Icon, children, id, action }: { icon: typeof Eye; children: React.ReactNode; id: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id={id} className="flex scroll-mt-6 items-center gap-2 text-lg font-semibold">
        <Icon className="size-5 text-primary" strokeWidth={1.75} aria-hidden /> {children}
      </h2>
      {action}
    </div>
  );
}

function AddLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Button asChild variant="outline" size="sm">
      <Link href={href}>
        <Plus aria-hidden /> {children}
      </Link>
    </Button>
  );
}

export default async function PlanPage() {
  const cycle = await requireActiveCycle();
  const { supabase } = await requireUser();
  const plan = await loadPlan(supabase, cycle.id);

  return (
    <div className="grid gap-10">
      <PageHeader
        title="Rencana 12 minggu"
        description={`Mulai ${formatDate(cycle.start_date, true)} · ${plan.goals.length} target · ${plan.tactics.length} taktik · ${weeklyLoad(plan.tactics)} item terjadwal per minggu`}
      >
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/peta-visi">
              <Network aria-hidden /> Peta visi
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/cetak">
              <Printer aria-hidden /> Cetak lembar A4
            </Link>
          </Button>
        </div>
      </PageHeader>

      <section className="grid gap-4" aria-labelledby="visi">
        <SectionTitle
          icon={Eye}
          id="visi"
          action={
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/peta-visi">
                  <Network aria-hidden /> Buka peta jaringan visi
                </Link>
              </Button>
              <AddLink href="/rencana/tambah/visi">Tambah visi</AddLink>
            </div>
          }
        >
          Visi
        </SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          {plan.visions.map((v) => (
            <article key={v.id} className="grid gap-2 rounded-xl border bg-card p-4">
              <h3 className="font-medium">{v.area}</h3>
              <p className="whitespace-pre-line text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Visi {horizonLabel(cycle.long_term_horizon, cycle.long_term_until)}:</span> {v.long_term_text}
              </p>
              <p className="text-sm">
                <span className="font-medium text-primary">12 minggu:</span> {v.twelve_week_text}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="target">
        <SectionTitle icon={Target} id="target" action={<AddLink href="/rencana/tambah/target">Tambah target</AddLink>}>
          Target dan taktik
        </SectionTitle>
        {plan.goals.map((g, i) => (
          <article key={g.id} className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
            <div className="grid gap-1">
              <h3 className="font-semibold">
                {i + 1}. {g.title}
              </h3>
              {g.metric_target !== null ? (
                <p className="text-sm text-muted-foreground tabular">
                  Indikator: {g.metric_start ?? 0} → {g.metric_target} {g.metric_unit}
                </p>
              ) : null}
            </div>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-medium">Kenapa penting</dt>
                <dd className="text-muted-foreground">{g.why_important}</dd>
              </div>
              <div>
                <dt className="font-medium">Jika tercapai</dt>
                <dd className="text-muted-foreground">{g.what_changes}</dd>
              </div>
            </dl>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Taktik untuk {g.title}</caption>
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th scope="col" className="py-2 pr-4 font-medium">
                      <ListChecks className="mr-1 inline size-3.5" aria-hidden /> Taktik
                    </th>
                    <th scope="col" className="py-2 font-medium">
                      Batas waktu
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {plan.tactics
                    .filter((t) => t.goal_id === g.id)
                    .map((t) => (
                      <tr key={t.id} className="border-b last:border-0">
                        <td className="py-2 pr-4">{t.title}</td>
                        <td className="py-2 text-muted-foreground">{scheduleLabel(t)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <Button asChild variant="ghost" size="sm" className="justify-self-start">
              <Link href={`/rencana/tambah/taktik?target=${g.id}`}>
                <Plus aria-hidden /> Tambah taktik<span className="sr-only"> untuk {g.title}</span>
              </Link>
            </Button>
          </article>
        ))}
      </section>

      <section className="grid gap-4" aria-labelledby="komitmen">
        <SectionTitle icon={Handshake} id="komitmen">
          Pertanggungjawaban dan komitmen
        </SectionTitle>
        <div className="grid gap-3 rounded-xl border bg-card p-4 text-sm sm:p-5">
          <p className="whitespace-pre-line">{cycle.accountability_actions}</p>
          <p className="text-muted-foreground">
            Ditandatangani {cycle.commitment_name}
            {cycle.commitment_signed_at ? `, ${new Date(cycle.commitment_signed_at).toLocaleDateString("id-ID", { dateStyle: "long" })}` : ""}.
          </p>
        </div>
        <details className="rounded-xl border bg-card p-4 sm:p-5">
          <summary className="cursor-pointer font-medium">Jawaban derajat kepemilikan</summary>
          <ol className="mt-4 grid gap-4 text-sm">
            {OWNERSHIP_QUESTIONS.map((q, i) => (
              <li key={q} className="grid gap-1">
                <p className="font-medium">
                  {i + 1}. {q}
                </p>
                <p className="whitespace-pre-line text-muted-foreground">{plan.answers[i + 1] || "–"}</p>
              </li>
            ))}
          </ol>
        </details>
      </section>
    </div>
  );
}
