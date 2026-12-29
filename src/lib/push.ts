import webpush from "web-push";
import { db } from "@/lib/db";

/**
 * Bildirim (VAPID) anahtarları.
 *
 * Ortam değişkenleri tanımlıysa onlar kullanılır. Değilse sunucu anahtarı bir kez
 * kendisi üretip veritabanında saklar: eksik ayar yüzünden bildirimler susmasın.
 */
interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

const SETTING_KEY = "vapid";
let cached: Promise<VapidKeys | null> | undefined;

async function loadKeys(): Promise<VapidKeys | null> {
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (pub && priv) return { publicKey: pub, privateKey: priv };

  // Güncelleme sırasında `db push` çalışmadıysa tablo henüz yoktur (şemadakiyle aynı tanım)
  await db.$executeRawUnsafe(
    `CREATE TABLE IF NOT EXISTS "AppSetting" ("key" TEXT NOT NULL, "value" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("key"))`
  );
  // İki süreç aynı anda başlarsa ilk yazan kazanır, ikisi de aynı kaydı okur
  await db.appSetting.createMany({
    data: [{ key: SETTING_KEY, value: JSON.stringify(webpush.generateVAPIDKeys()) }],
    skipDuplicates: true,
  });
  const row = await db.appSetting.findUniqueOrThrow({ where: { key: SETTING_KEY } });
  return JSON.parse(row.value) as VapidKeys;
}

function vapidKeys(): Promise<VapidKeys | null> {
  cached ??= loadKeys()
    .then((keys) => {
      if (keys) {
        webpush.setVapidDetails(process.env.VAPID_CONTACT || "mailto:support@kaloriai.app", keys.publicKey, keys.privateKey);
      }
      return keys;
    })
    .catch((err) => {
      console.error("[push] bildirim anahtarı hazırlanamadı:", err);
      cached = undefined; // sonraki istekte yeniden dene
      return null;
    });
  return cached;
}

export async function getVapidPublicKey(): Promise<string | null> {
  return (await vapidKeys())?.publicKey ?? null;
}

export interface PushPayload {
  title: string;
  body: string;
  tag?: string;
  url?: string;
  /** Bildirim simgesi (iPhone her zaman uygulama simgesini gösterir) */
  icon?: string;
}

export interface PushResult {
  sent: number;
  /** Bildirim sunucusunun artık tanımadığı, silinen cihazlar */
  pruned: number;
  /** Ulaşılamayan ama kaydı duran cihazlar */
  failed: number;
}

/** Send a payload to every endpoint of a user; prunes endpoints the push service reports as gone */
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<PushResult> {
  if (!(await vapidKeys())) return { sent: 0, pruned: 0, failed: 0 };
  const endpoints = await db.pushEndpoint.findMany({ where: { userId } });
  if (endpoints.length === 0) return { sent: 0, pruned: 0, failed: 0 };

  let sent = 0;
  let pruned = 0;
  let failed = 0;
  await Promise.all(
    endpoints.map(async (ep) => {
      try {
        await webpush.sendNotification(
          { endpoint: ep.endpoint, keys: { p256dh: ep.p256dh, auth: ep.auth } },
          JSON.stringify(payload),
          // timeout: yanıt vermeyen bir bildirim sunucusu taramayı kilitlemesin
          { TTL: 60 * 60 * 24, timeout: 10_000 }
        );
        sent += 1;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        // 404/410 = subscription gone → prune so dead endpoints don't pile up
        if (status === 404 || status === 410) {
          await db.pushEndpoint.delete({ where: { id: ep.id } }).catch(() => {});
          pruned += 1;
        } else {
          failed += 1;
          // Sessiz kalırsa "bildirim gelmiyor" şikâyetinin nedeni hiç görünmez
          console.error(
            `[push] gönderilemedi (${new URL(ep.endpoint).host}, HTTP ${status ?? "yok"}):`,
            (err as { body?: string }).body?.trim() || (err as Error).message
          );
        }
      }
    })
  );
  return { sent, pruned, failed };
}
