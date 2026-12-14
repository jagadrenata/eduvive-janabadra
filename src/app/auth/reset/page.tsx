import type { Metadata } from "next";
import { Logo } from "@/components/common";
import { requireUser } from "@/lib/data";
import { ResetForm } from "../../(auth)/auth-forms";

export const metadata: Metadata = { title: "Password baru" };

export default async function ResetPage() {
  await requireUser();
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-8 px-4 py-12">
      <Logo />
      <div className="grid w-full max-w-sm gap-6 rounded-xl border bg-card p-6">
        <h1 className="text-xl font-semibold">Buat password baru</h1>
        <ResetForm />
      </div>
    </main>
  );
}
