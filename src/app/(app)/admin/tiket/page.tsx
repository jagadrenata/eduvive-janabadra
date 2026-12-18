import type { Metadata } from "next";
import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { decryptOpt } from "@/lib/crypto";
import { requireUser } from "@/lib/data";
import { ticketPriorityLabel, ticketStatusLabel } from "@/lib/tickets";

// Membaca data tiket per permintaan; boleh menunggu server.
export const instant = false;

export const metadata: Metadata = { title: "Tiket · Admin" };

type AdminTicketRow = {
  id: string;
  email: string;
  subject: string;
  priority: string;
  status: string;
  created_at: string;
  updated_at: string;
  message_count: number;
};

const dateTime = (iso: string) => new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

export default async function AdminTicketsPage() {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("admin_ticket_list");
  const tickets = ((data ?? []) as AdminTicketRow[]).map((t) => ({ ...t, subject: decryptOpt(t.subject) }));
  const migrationMissing = error?.code === "PGRST202" || error?.code === "42P01";

  return (
    <div className="grid gap-4">
      <PageHeader
        title="Tiket bantuan"
        description="Tiket dari pengguna beserta permintaan perubahan target/taktik. Balas lewat halaman detail; subjek dan pesan didekripsi hanya di server untuk keperluan balasan."
      />
      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {migrationMissing
            ? "Fitur tiket belum tersedia. Jalankan migrasi terbaru di Supabase."
            : "Daftar tiket gagal dimuat. Coba muat ulang halaman."}
        </p>
      ) : null}
      {tickets.length ? (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Subjek</TableHead>
                <TableHead scope="col">Pengguna</TableHead>
                <TableHead scope="col">Prioritas</TableHead>
                <TableHead scope="col">Status</TableHead>
                <TableHead scope="col">Pesan</TableHead>
                <TableHead scope="col">Diperbarui</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tickets.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>
                    <Link href={`/admin/tiket/${t.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
                      {t.subject || "(tanpa subjek)"}
                    </Link>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{t.email}</TableCell>
                  <TableCell>{ticketPriorityLabel(t.priority)}</TableCell>
                  <TableCell>{ticketStatusLabel(t.status)}</TableCell>
                  <TableCell className="tabular">{t.message_count}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{dateTime(t.updated_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : !error ? (
        <p className="flex items-center gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
          <LifeBuoy className="size-4" aria-hidden /> Belum ada tiket dari pengguna.
        </p>
      ) : null}
    </div>
  );
}
