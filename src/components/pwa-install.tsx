"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { CheckCircle2, CloudOff, Download, Share, Wifi } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOnline } from "@/components/online";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

type InstallWindow = Window & { __evInstallPrompt?: InstallPromptEvent };

function installSnapshot() {
  const w = window as InstallWindow;
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return `${standalone ? 1 : 0}:${ios ? 1 : 0}:${w.__evInstallPrompt ? 1 : 0}`;
}

function subscribeInstall(callback: () => void) {
  const mq = window.matchMedia("(display-mode: standalone)");
  const onChange = () => callback();
  mq.addEventListener?.("change", onChange);
  window.addEventListener("eduvive:installprompt", onChange);
  window.addEventListener("eduvive:installchange", onChange);
  window.addEventListener("appinstalled", onChange);
  return () => {
    mq.removeEventListener?.("change", onChange);
    window.removeEventListener("eduvive:installprompt", onChange);
    window.removeEventListener("eduvive:installchange", onChange);
    window.removeEventListener("appinstalled", onChange);
  };
}

/** Kartu pasang aplikasi (PWA) + status koneksi halaman. Memakai event beforeinstallprompt yang ditangkap awal di root layout. */
export function PwaInstall() {
  const online = useOnline();
  const snapshot = useSyncExternalStore(subscribeInstall, installSnapshot, () => "0:0:0");
  const [standaloneFlag, iosFlag, promptFlag] = snapshot.split(":");
  const standalone = standaloneFlag === "1";
  const ios = iosFlag === "1";
  const promptReady = promptFlag === "1";
  const [accepted, setAccepted] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [pending, setPending] = useState(false);
  const installed = accepted || standalone;

  useEffect(() => {
    const onInstalled = () => {
      const w = window as InstallWindow;
      w.__evInstallPrompt = undefined;
      setAccepted(true);
      window.dispatchEvent(new Event("eduvive:installchange"));
    };
    window.addEventListener("appinstalled", onInstalled);
    return () => window.removeEventListener("appinstalled", onInstalled);
  }, []);

  const install = useCallback(async () => {
    const w = window as InstallWindow;
    const promptEvent = w.__evInstallPrompt;
    if (!promptEvent) {
      setShowSteps((value) => !value);
      return;
    }
    setPending(true);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice.catch(() => null);
      w.__evInstallPrompt = undefined;
      window.dispatchEvent(new Event("eduvive:installchange"));
      if (choice?.outcome === "accepted") setAccepted(true);
      else setShowSteps(true);
    } catch {
      setShowSteps(true);
    } finally {
      setPending(false);
    }
  }, []);

  return (
    <div className="grid gap-3">
      <p role="status" className="flex items-start gap-2 text-sm leading-snug text-muted-foreground">
        {online ? <Wifi className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> : <CloudOff className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />}
        <span>
          {online
            ? "Online — perubahan langsung tersimpan ke server."
            : "Offline — checklist dan catatan tetap bisa diisi, lalu disinkronkan saat online."}
        </span>
      </p>

      {installed ? (
        <p className="flex items-center gap-2 text-sm font-medium">
          <CheckCircle2 className="size-4 text-success" aria-hidden /> Eduvive sudah terpasang di perangkat ini.
        </p>
      ) : (
        <>
          <Button type="button" variant="outline" disabled={pending} onClick={() => void install()} className="justify-self-start max-sm:w-full">
            <Download aria-hidden /> {pending ? "Membuka dialog…" : promptReady ? "Pasang aplikasi Eduvive" : "Lihat cara memasang aplikasi"}
          </Button>
          {showSteps && !promptReady ? (
            <div className="rounded-xl border border-border bg-muted/30 p-3 text-sm leading-relaxed text-muted-foreground">
              {ios ? (
                <p className="flex items-start gap-2">
                  <Share className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  <span>
                    Di Safari iPhone/iPad: tekan tombol <strong className="text-foreground">Bagikan</strong>, lalu pilih{" "}
                    <strong className="text-foreground">Tambah ke Layar Utama</strong>.
                  </span>
                </p>
              ) : (
                <p>
                  Buka menu browser (ikon tiga titik di kanan atas), lalu pilih <strong className="text-foreground">Pasang aplikasi</strong> atau{" "}
                  <strong className="text-foreground">Tambahkan ke layar utama</strong>. Ajakan otomatis muncul di Chrome/Edge saat aplikasi belum terpasang.
                </p>
              )}
            </div>
          ) : null}
        </>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">
        Dengan dipasang, Eduvive terbuka seperti aplikasi biasa dan halaman yang pernah dibuka tetap tersedia saat offline.
      </p>
    </div>
  );
}
