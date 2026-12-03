"use client";

import { useEffect, useState } from "react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function DownloadIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v12m0 0l-4-4m4 4l4-4" />
      <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  );
}

export function PwaRegister() {
  const [deferred, setDeferred] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferred(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    setIsIOS(
      /iPad|iPhone|iPod/.test(navigator.userAgent) &&
        !(window as Window & { MSStream?: unknown }).MSStream,
    );
    setInstalled(window.matchMedia("(display-mode: standalone)").matches);
    setOffline(!navigator.onLine);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
  };

  if (installed && !offline) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex flex-col items-end gap-2 px-4 lg:bottom-6 lg:px-8">
      {offline && (
        <p className="pointer-events-auto rounded-full border border-amber-400/20 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-200">
          กำลังออฟไลน์ · ใช้หน้าที่เคยเปิดไว้ได้
        </p>
      )}

      {!installed && (deferred || isIOS) && (
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          {showIosHelp && (
            <p className="max-w-[260px] rounded-2xl border border-white/10 bg-slate-950/90 p-3 text-xs leading-relaxed text-slate-300 shadow-xl backdrop-blur">
              แตะปุ่มแชร์ของ Safari → เลือก “เพิ่มในหน้าจอโฮม” → แตะ “เพิ่ม” เพื่อติดตั้งแอป
            </p>
          )}
          <button
            type="button"
            onClick={() => (deferred ? void handleInstall() : setShowIosHelp((value) => !value))}
            className="inline-flex min-h-12 items-center gap-2 rounded-full border border-indigo-300/30 bg-indigo-500/90 px-5 text-sm font-bold text-white shadow-lg shadow-indigo-950/40 transition active:scale-95"
          >
            <DownloadIcon className="h-4 w-4" />
            {deferred ? "ติดตั้งแอป" : "วิธีติดตั้งบน iPhone"}
          </button>
        </div>
      )}
    </div>
  );
}
