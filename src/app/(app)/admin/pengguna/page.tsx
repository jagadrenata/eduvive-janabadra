import type { Metadata } from "next";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "@/lib/data";
import { AccountAction } from "./account-action";

// Membaca params/searchParams per permintaan; boleh menunggu server.
export const instant = false;

export const metadata: Metadata = { title: "Pengguna · Admin" };

type Row = {
  id: string;
  email: string;
  full_name: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  email_confirmed: boolean;
  banned: boolean;
  cycle_status: string | null;
  cycle_start: string | null;
};

const STATUS: Record<string, string> = { draft: "Menyusun rencana", active: "Siklus aktif", review: "Review", archived: "Arsip" };
const date = (v: string | null) => (v ? new Date(v).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "–");

function weekOf(start: string | null) {
  if (!start) return null;
  const days = Math.floor((Date.now() - Date.parse(`${start}T00:00:00+07:00`)) / 86_400_000);
  return days < 0 ? null : Math.floor(days / 7) + 1;
}

export default async function AdminUsers({ searchParams }: PageProps<"/admin/pengguna">) {
  const { supabase, userId } = await requireUser();
  const { q } = await searchParams;
  const search = typeof q === "string" && q.trim() ? q.trim() : null;
  const { data, error } = await supabase.rpc("admin_user_overview", { p_search: search });
  const rows = (data ?? []) as Row[];

  return (
    <div className="grid gap-4">
      <form role="search" className="flex max-w-md gap-2">
        <Label htmlFor="q" className="sr-only">
          Cari email
        </Label>
        <Input id="q" name="q" type="search" placeholder="Cari email" defaultValue={search ?? ""} />
        <Button type="submit" variant="outline" size="lg">
          <Search aria-hidden /> Cari
        </Button>
      </form>
      {error ? <p role="alert" className="text-sm text-destructive">Daftar pengguna gagal dimuat.</p> : null}
      <p className="text-sm text-muted-foreground">{rows.length} pengguna{rows.length === 200 ? " (maksimal 200 ditampilkan, persempit pencarian)" : ""}.</p>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Pengguna</TableHead>
              <TableHead scope="col">Daftar</TableHead>
              <TableHead scope="col">Terakhir masuk</TableHead>
              <TableHead scope="col">Status</TableHead>
              <TableHead scope="col">
                <span className="sr-only">Aksi</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((u) => {
              const week = u.cycle_status === "active" ? weekOf(u.cycle_start) : null;
              return (
                <TableRow key={u.id}>
                  <TableCell>
                    <p className="font-medium">{u.full_name || "–"}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{date(u.created_at)}</TableCell>
                  <TableCell className="whitespace-nowrap">{date(u.last_sign_in_at)}</TableCell>
                  <TableCell>
                    <div className="grid gap-0.5 text-sm">
                      <span>
                        {u.cycle_status ? STATUS[u.cycle_status] : "Belum mulai"}
                        {week ? ` · minggu ${Math.min(week, 13)}` : ""}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {u.banned ? "Dinonaktifkan" : u.email_confirmed ? "Terverifikasi" : "Belum verifikasi"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {u.id === userId ? (
                      <span className="text-xs text-muted-foreground">Akun kamu</span>
                    ) : (
                      <div className="flex justify-end gap-2">
                        <AccountAction action={u.banned ? "unban" : "ban"} userId={u.id} email={u.email} />
                        <AccountAction action="delete" userId={u.id} email={u.email} />
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
