import type { Metadata } from "next";
import { Logo } from "@/components/common";
import { requireUser } from "@/lib/data";
import { ResetForm } from "../../(auth)/auth-forms";

export const metadata: Metadata = {
  title: "Password baru",
  robots: { index: false, follow: false },
};

export default async function ResetPage() {
  await requireUser();
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-8 px-4 py-12">
      <Logo />
      <div className="surface grid w-full max-w-md gap-6 rounded-3xl p-6 sm:p-8">
        <div className="grid gap-2">
          <p className="text-xs font-semibold tracking-[0.1em] text-primary uppercase">Keamanan akun</p>
          <h1 className="display-title text-[1.75rem]">Buat password baru</h1>
        </div>
        <ResetForm />
      </div>
    </main>
  );
}
