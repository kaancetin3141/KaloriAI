import { NextResponse } from "next/server";
import { schedulerStatus } from "@/lib/scheduler";
import { aiConfigured } from "@/lib/ai-chat";

// KaloriAI — hafif sağlık ucu (Liveness probe)
// Ana sayfa derlemesini tetiklemeden sürecin ayakta olduğunu doğrular.
export const dynamic = "force-dynamic";

export async function GET() {
  // Veritabanı takılırsa sağlık ucu beklemesin
  const push = await Promise.race([schedulerStatus(), new Promise<null>((r) => setTimeout(() => r(null), 2000))]);
  return NextResponse.json({
    ok: true,
    service: "kaloriai",
    port: 3003,
    db: "kaloriai@postgresql-17",
    // Bildirimler dışarıdan da kontrol edilebilsin (kişisel veri yok)
    push: push && { keys: push.pushConfigured, scheduler: push.running, lastScan: push.lastScan?.now ?? null },
    ai: { key: aiConfigured() },
    at: new Date().toISOString(),
  });
}
