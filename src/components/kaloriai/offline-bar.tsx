"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useShallow } from "zustand/react/shallow";
import { AlertTriangle, BookOpen, ChevronRight, CloudOff, CloudUpload, Droplets, Dumbbell, Loader2, Ruler, Trash2, Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { flushQueue, opItems, pendingOps, removeOp, setOffline, useOffline, type QueuedOp } from "@/lib/offline";
import { mealLabel, useAppStore, type MealKey } from "@/stores/app-store";
import { cn } from "@/lib/utils";

const RETRY_MS = 30_000;

const ICONS: Record<string, typeof Utensils> = {
  "/api/diary": Utensils,
  "/api/water": Droplets,
  "/api/measurements": Ruler,
  "/api/lessons": BookOpen,
};

/** Bağlantı durumu ve bekleyen kayıtlar. Her şey yolundaysa hiçbir şey göstermez. */
export function OfflineBar() {
  const { dict, locale, mealNames } = useAppStore();
  const d = dict.offline;
  const qc = useQueryClient();
  const { toast } = useToast();
  const offline = useOffline((s) => s.offline);
  const ops = useOffline(useShallow(pendingOps));
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const failed = ops.filter((o) => o.failed).length;
  const waiting = ops.length - failed;

  const send = async () => {
    setBusy(true);
    try {
      const n = await flushQueue();
      if (n > 0) {
        await qc.invalidateQueries();
        toast({ title: d.sent.replace("{n}", String(n)) });
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    // Yiyecek listesi telefonda dursun ki internetsiz arama çalışsın
    const t = window.setTimeout(() => void api("/api/foods/offline").catch(() => {}), 4000);
    const down = () => setOffline(true);
    window.addEventListener("offline", down);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("offline", down);
    };
  }, []);

  useEffect(() => {
    if (!offline && waiting === 0) return;
    const attempt = async () => {
      if (document.visibilityState !== "visible" || navigator.onLine === false) return;
      if (waiting > 0) return send();
      // Bekleyen kayıt yok: bağlantının döndüğünü anlamak için küçük bir istek
      if (await fetch("/api/auth/me", { signal: AbortSignal.timeout(10_000) }).then((r) => r.ok, () => false)) {
        setOffline(false);
        void qc.invalidateQueries();
      }
    };
    const run = () => void attempt();
    run();
    const iv = window.setInterval(run, RETRY_MS);
    window.addEventListener("online", run);
    document.addEventListener("visibilitychange", run);
    return () => {
      window.clearInterval(iv);
      window.removeEventListener("online", run);
      document.removeEventListener("visibilitychange", run);
    };
  }, [offline, waiting]);

  const describe = (op: QueuedOp): { title: string; sub: string } => {
    const day = new Date(`${op.body.date}T00:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "long", timeZone: "UTC" });
    if (op.path === "/api/water") return { title: `${dict.today.water} · ${op.body.deltaMl} ${dict.common.ml}`, sub: day };
    if (op.path === "/api/measurements") return { title: d.measurement, sub: day };
    if (op.path === "/api/lessons") return { title: d.lesson, sub: day };
    if (op.path !== "/api/diary") return { title: `${d.workout} · ${op.body.durationMin} ${dict.common.min}`, sub: day };
    const items = opItems(op);
    const kcal = Math.round(items.reduce((a, i) => a + i.kcal, 0));
    return { title: items.map((i) => i.name).join(", "), sub: `${mealLabel(dict, mealNames, op.body.mealType as MealKey)} · ${kcal} ${dict.common.kcal} · ${day}` };
  };

  const empty = !offline && ops.length === 0;
  const text = offline
    ? waiting > 0
      ? d.offlineWaiting.replace("{n}", String(waiting))
      : d.offline
    : failed > 0
      ? d.failed.replace("{n}", String(failed))
      : d.waiting.replace("{n}", String(waiting));
  const Icon = offline ? CloudOff : failed > 0 ? AlertTriangle : CloudUpload;

  return (
    <>
      <div role="status" className={cn(empty ? "sr-only" : "sticky top-0 z-30 mb-3 pt-[env(safe-area-inset-top)]")}>
        {!empty && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={cn(
              "flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-sm font-medium shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              failed > 0 && !offline
                ? "border-destructive/40 bg-card text-destructive"
                : offline
                  ? "border-amber-500/40 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
                  : "border-primary/40 bg-card text-foreground"
            )}
          >
            <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">{text}</span>
            {busy ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden /> : <ChevronRight className="h-4 w-4 shrink-0 opacity-60" aria-hidden />}
          </button>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{ops.length > 0 ? d.listTitle : offline ? d.offline : d.allSent}</DialogTitle>
            <DialogDescription>{ops.length > 0 ? d.listSub : d.offlineSub}</DialogDescription>
          </DialogHeader>
          {ops.length > 0 && (
            <ul className="divide-y rounded-xl border">
              {ops.map((op) => {
                const OpIcon = ICONS[op.path] ?? Dumbbell;
                const { title, sub } = describe(op);
                return (
                  <li key={op.id} className="flex items-center gap-3 py-2 pl-3 pr-1">
                    <OpIcon className={cn("h-4 w-4 shrink-0", op.failed ? "text-destructive" : "text-primary")} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{title}</p>
                      <p className="text-xs text-muted-foreground">{sub}</p>
                      {op.failed && <p className="text-xs text-destructive">{d.rejected}</p>}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-11 w-11 shrink-0"
                      aria-label={`${dict.common.delete}: ${title}`}
                      onClick={() => {
                        removeOp(op.id);
                        void qc.invalidateQueries({ queryKey: ["diary"] });
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" aria-hidden />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
          {waiting > 0 && (
            <Button className="min-h-[44px] w-full" onClick={() => void send()} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <CloudUpload className="h-4 w-4" aria-hidden />}
              {d.sendNow}
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
