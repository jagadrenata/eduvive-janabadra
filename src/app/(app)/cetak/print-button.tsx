"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Tombol cetak memakai dialog cetak browser; @media print menyembunyikan navigasi (PRD F19.2). */
export function PrintButton() {
  return (
    <Button type="button" onClick={() => window.print()}>
      <Printer aria-hidden /> Cetak / simpan PDF
    </Button>
  );
}
