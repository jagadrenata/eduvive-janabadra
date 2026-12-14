import type { Metadata } from "next";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "@/lib/data";

export const metadata: Metadata = { title: "Audit log · Admin" };

const ACTION: Record<string, string> = { ban: "Nonaktifkan", unban: "Aktifkan", delete: "Hapus akun" };

export default async function AdminAudit() {
  const { supabase } = await requireUser();
  const [{ data: logs }, { data: users }] = await Promise.all([
    supabase.from("admin_audit_logs").select("id, admin_id, action, target_email, reason, created_at").order("created_at", { ascending: false }).limit(200),
    supabase.rpc("admin_user_overview", { p_search: null }),
  ]);
  const emails = new Map(((users ?? []) as { id: string; email: string }[]).map((u) => [u.id, u.email]));

  if (!logs?.length) return <p className="text-sm text-muted-foreground">Belum ada aksi admin yang tercatat.</p>;

  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <Table>
        <caption className="sr-only">Audit log aksi admin, terbaru di atas</caption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Waktu</TableHead>
            <TableHead scope="col">Admin</TableHead>
            <TableHead scope="col">Aksi</TableHead>
            <TableHead scope="col">Akun</TableHead>
            <TableHead scope="col">Alasan</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {logs.map((l) => (
            <TableRow key={l.id}>
              <TableCell className="whitespace-nowrap tabular">
                {new Date(l.created_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })}
              </TableCell>
              <TableCell>{(l.admin_id && emails.get(l.admin_id)) || "–"}</TableCell>
              <TableCell>{ACTION[l.action] ?? l.action}</TableCell>
              <TableCell>{l.target_email}</TableCell>
              <TableCell className="max-w-xs whitespace-normal">{l.reason}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
