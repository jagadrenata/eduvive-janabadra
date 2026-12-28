import type { Metadata } from "next";
import { Check, CircleCheck, Package as PackageIcon } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { PackagePurchase } from "@/components/package-purchase";
import { requireUser } from "@/lib/data";
import { loadUserPackage } from "@/lib/package-data";
import { PACKAGE_CATALOG, packageFeatureList, type PendingPackagePayment } from "@/lib/packages";

export const instant = false;

export const metadata: Metadata = { title: "Paket layanan" };

export default async function PackagePage({ searchParams }: { searchParams: Promise<{ paket?: string | string[]; impor?: string | string[] }> }) {
  const sp = await searchParams;
  const paket = Array.isArray(sp.paket) ? sp.paket[0] : sp.paket;
  const impor = (Array.isArray(sp.impor) ? sp.impor[0] : sp.impor) === "1";
  const { supabase, userId } = await requireUser();
  const userPackage = await loadUserPackage(supabase, userId);
  const pendingRes = await supabase
    .from("package_payments")
    .select("id, package_code, amount, midtrans_order_id, redirect_url, payment_method, proof_path, proof_name, qris_submitted_at, created_at")
    .eq("user_id", userId)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<PendingPackagePayment>();
  const pendingPayment = pendingRes.data ?? null;
  const freeDef = PACKAGE_CATALOG.free;
  const freeCurrent = userPackage.code === "free";

  return (
    <div className="grid gap-7">
      <PageHeader
        eyebrow="Layanan Eduvive"
        title="Paket layanan"
        description="Pilih paket Free, Junior, atau Senior. Pembayaran paket sepenuhnya menjadi biaya layanan platform untuk fasilitas Eduvive, bukan taruhan atau perjudian."
      >
        {userPackage.hasPackageRow || freeCurrent ? (
          <Badge variant="outline" className="w-fit">
            <PackageIcon aria-hidden /> Paket aktif: {userPackage.name}
          </Badge>
        ) : null}
      </PageHeader>

      {impor ? (
        <p role="status" className="flex items-start gap-2 rounded-2xl border border-primary/30 bg-primary/[0.045] p-3.5 text-sm leading-relaxed">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            Impor progres berhasil. Siklusmu sudah aktif dan bisa langsung dipakai. Pilih paket Junior atau Senior di bawah bila ingin membuka
            accumulated coin, partnership, dan fitur lainnya; paket Free tetap bisa digunakan tanpa memilih paket berbayar.
          </span>
        </p>
      ) : null}

      {paket === "cek" ? (
        <p role="status" className="rounded-2xl border border-primary/30 bg-primary/[0.045] p-3.5 text-sm leading-relaxed">
          Pembayaran paket sedang diverifikasi. Tekan <strong>Cek status sekarang</strong> atau muat ulang halaman ini setelah pembayaran selesai.
        </p>
      ) : null}

      <PackagePurchase
        userId={userId}
        currentCode={userPackage.code}
        pendingPayment={pendingPayment}
        source="paket"
        freeCard={
          <article className="surface grid content-start gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby="paket-free">
            <div className="flex items-start justify-between gap-2">
              <div className="grid gap-1">
                <h2 id="paket-free" className="section-title text-xl">
                  {freeDef.name}
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">{freeDef.tagline}</p>
              </div>
              {freeCurrent ? (
                <Badge className="shrink-0">
                  <Check aria-hidden /> Aktif
                </Badge>
              ) : null}
            </div>
            <div className="grid gap-0.5">
              <p className="text-2xl font-bold tracking-[-0.03em] tabular">Rp0</p>
              <p className="text-xs text-muted-foreground">Tanpa biaya · tanpa EV Coin · fitur dasar</p>
            </div>
            <ul className="grid gap-2 text-sm">
              {packageFeatureList(freeDef).map((feature) => (
                <li key={feature} className="flex items-start gap-2 leading-snug">
                  <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            {freeCurrent ? (
              <p className="rounded-xl border border-dashed border-border bg-muted/25 p-3 text-xs leading-relaxed text-muted-foreground">
                Paket Free aktif. Pilih Junior atau Senior di samping untuk membuka fitur lebih lengkap.
              </p>
            ) : (
              <p className="rounded-xl border border-dashed border-border bg-muted/25 p-3 text-xs leading-relaxed text-muted-foreground">
                Paket Free selalu menjadi fitur dasar akunmu; paket berbayar menambah fitur di atasnya.
              </p>
            )}
          </article>
        }
      />
    </div>
  );
}
