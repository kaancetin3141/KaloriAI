"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BellOff, BellRing, Loader2, Send, SquarePlus, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { disablePushSubscription, enablePushSubscription, syncPushSubscription } from "@/lib/push-client";
import type { Reminder } from "@/lib/types";
import { useAppStore } from "@/stores/app-store";

type State = "checking" | "ios-install" | "unsupported" | "blocked" | "off" | "on";

const DISMISS_KEY = "kaloriai_notif_card_closed";
/** Hiç hatırlatıcısı olmayan kullanıcı için ilk açılışta kurulanlar */
const FIRST_REMINDERS = [
  { type: "breakfast", time: "09:00" },
  { type: "lunch", time: "12:30" },
  { type: "dinner", time: "19:00" },
] as const;

/** iPhone/iPad'de web bildirimi yalnızca Ana Ekrana eklenmiş uygulamada çalışır. */
function isIosBrowserTab(): boolean {
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios && !window.matchMedia("(display-mode: standalone)").matches;
}

async function detect(): Promise<State> {
  if (isIosBrowserTab()) return "ios-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  // "Açık" yalnızca sunucu bu cihaza gerçekten gönderebiliyorsa yazılır
  return (await syncPushSubscription()) ? "on" : "off";
}

/**
 * Bildirim kurulumu: izin, cihaz kaydı ve ilk hatırlatıcılar tek düğmede.
 * `prompt`: Bugün ekranındaki, yalnızca bildirimler kapalıyken görünen kart.
 */
export function NotificationSetup({ prompt = false }: { prompt?: boolean }) {
  const dict = useAppStore((s) => s.dict);
  const d = dict.notifications;
  const { toast } = useToast();
  const qc = useQueryClient();
  const [state, setState] = useState<State>("checking");
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(() => prompt && window.localStorage.getItem(DISMISS_KEY) === "1");

  useEffect(() => {
    let alive = true;
    void detect().then((s) => alive && setState(s));
    return () => {
      alive = false;
    };
  }, []);

  const enable = async () => {
    setBusy(true);
    try {
      // İzin ilk iş istenir: iPhone, araya ağ isteği girerse dokunuşu geçersiz sayar
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "off");
        return;
      }
      const { publicKey } = await api<{ publicKey: string | null }>("/api/push");
      if (!publicKey) throw new Error("PUSH_NOT_CONFIGURED");
      await enablePushSubscription(publicKey);
      const { reminders } = await api<{ reminders: Reminder[] }>("/api/reminders");
      if (reminders.length === 0) {
        await Promise.all(FIRST_REMINDERS.map((r) => api("/api/reminders", { body: { ...r, enabled: true } })));
        await qc.invalidateQueries({ queryKey: ["reminders"] });
      }
      setState("on");
      toast({ description: reminders.length === 0 ? d.enabledWithMeals : reminders.some((r) => r.enabled) ? d.enabled : d.enabledNoReminder });
    } catch (err) {
      console.error("[push] kurulum:", err);
      toast({ description: d.failed, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    try {
      await disablePushSubscription();
      setState("off");
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    try {
      const res = await api<{ sent: number; failed: number }>("/api/push", { method: "PUT" });
      if (res.sent === 0) setState(await detect());
      toast({
        description: res.sent > 0 ? d.testSent : res.failed > 0 ? d.testFailed : d.testNone,
        variant: res.sent > 0 ? "default" : "destructive",
      });
    } catch {
      toast({ description: dict.common.error, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  if (prompt && (closed || !(state === "off" || state === "ios-install"))) return null;

  const title = { checking: dict.common.loading, "ios-install": d.iosTitle, unsupported: d.unsupported, blocked: d.blockedTitle, off: d.offTitle, on: d.onTitle }[state];
  const body = { checking: "", "ios-install": "", unsupported: "", blocked: d.blockedBody, off: d.offBody, on: d.onBody }[state];

  return (
    <div className="relative rounded-2xl border bg-card p-4">
      <div className={prompt ? "flex items-start gap-3 pr-9" : "flex items-start gap-3"}>
        {state === "off" || state === "on" || state === "ios-install" ? (
          <img src="/art/zil.webp" alt="" width={48} height={48} className="h-12 w-12 shrink-0" />
        ) : (
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground" aria-hidden>
            {state === "checking" ? <Loader2 className="h-5 w-5 animate-spin" /> : <BellOff className="h-5 w-5" />}
          </span>
        )}
        <div className="min-w-0 flex-1" aria-live="polite">
          <p className="text-sm font-semibold leading-snug">{title}</p>
          {body && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{body}</p>}
          {state === "ios-install" && (
            <ol className="mt-2 space-y-2 text-xs leading-relaxed text-muted-foreground">
              <li className="flex items-center gap-2"><Share className="h-4 w-4 shrink-0 text-primary" aria-hidden />{d.iosStep1}</li>
              <li className="flex items-center gap-2"><SquarePlus className="h-4 w-4 shrink-0 text-primary" aria-hidden />{d.iosStep2}</li>
              <li className="flex items-center gap-2"><BellRing className="h-4 w-4 shrink-0 text-primary" aria-hidden />{d.iosStep3}</li>
            </ol>
          )}
        </div>
      </div>
      {state === "off" && (
        <Button className="mt-3 h-11 w-full" onClick={enable} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <BellRing className="h-4 w-4" aria-hidden />}
          {d.enable}
        </Button>
      )}
      {state === "on" && (
        <div className="mt-3 grid grid-cols-[3fr_2fr] gap-2">
          <Button variant="outline" className="h-11 px-2" onClick={test} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
            {d.test}
          </Button>
          <Button variant="ghost" className="h-11 text-muted-foreground" onClick={disable} disabled={busy}>
            <BellOff className="h-4 w-4" aria-hidden />
            {d.disable}
          </Button>
        </div>
      )}
      {prompt && (
        <button
          type="button"
          className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:bg-accent"
          aria-label={dict.common.close}
          onClick={() => {
            window.localStorage.setItem(DISMISS_KEY, "1");
            setClosed(true);
          }}
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      )}
    </div>
  );
}
