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

  if (!logs?.length) return <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">Belum ada aksi admin yang tercatat.</p>;

  return (
    <>
    <ul className="grid gap-2.5 md:hidden">
      {logs.map((l) => (
        <li key={l.id} className="surface grid gap-2 rounded-2xl p-4 text-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <span className="rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] font-semibold">
              {ACTION[l.action] ?? l.action}
            </span>
            <span className="text-xs text-muted-foreground tabular">
              {new Date(l.created_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })}
            </span>
          </div>
          <dl className="grid gap-1.5 border-t border-border/70 pt-2.5 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Akun</dt>
              <dd className="text-right break-all">{l.target_email}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Admin</dt>
              <dd className="text-right break-all">{(l.admin_id && emails.get(l.admin_id)) || "–"}</dd>
            </div>
          </dl>
          <p className="rounded-xl bg-muted/40 p-2.5 text-xs leading-relaxed break-words text-muted-foreground">{l.reason}</p>
        </li>
      ))}
    </ul>
    <div className="surface hidden overflow-x-auto rounded-2xl md:block">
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
    </>
  );
}
