"use client";

import { api } from "@/lib/api";

/**
 * Bu cihazın arka plan bildirimi aboneliği (tarayıcı tarafı).
 *
 * Tarayıcıda abonelik olması tek başına yetmez: sunucu kaydı silinmiş, bildirim
 * anahtarı değişmiş ya da cihazda başka hesap açılmış olabilir. O durumda ekranda
 * "açık" yazar ama bildirim gelmez. Bu yüzden abonelik her açılışta sunucuyla eşitlenir.
 */

/** Hatırlatıcıları bu cihaza sunucu mu ulaştırıyor? null = henüz bilinmiyor */
let covered: boolean | null = null;

export function serverPushCoversDevice(): boolean | null {
  return covered;
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

function usesKey(sub: PushSubscription, key: Uint8Array): boolean {
  const current = sub.options?.applicationServerKey;
  if (!current) return true; // tarayıcı anahtarı bildirmiyor — karşılaştırılamaz
  const bytes = new Uint8Array(current);
  return bytes.length === key.length && bytes.every((b, i) => b === key[i]);
}

async function currentSubscription(): Promise<{ reg: ServiceWorkerRegistration; sub: PushSubscription } | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  return reg && sub ? { reg, sub } : null;
}

/** Aboneliği sunucunun güncel anahtarıyla kurar ve sunucuya kaydeder */
async function subscribeWithKey(reg: ServiceWorkerRegistration, publicKey: string): Promise<void> {
  const key = urlBase64ToUint8Array(publicKey);
  let sub = await reg.pushManager.getSubscription();
  // Eski anahtarla kurulu abonelik varken subscribe() hata verir — önce kaldır
  if (sub && !usesKey(sub, key)) {
    await deleteEndpoint(sub);
    await sub.unsubscribe();
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key as BufferSource,
  });
  const json = sub.toJSON();
  await api("/api/push", {
    body: {
      endpoint: sub.endpoint,
      keys: { p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" },
      userAgent: navigator.userAgent.slice(0, 300),
    },
  });
}

/** Var olan aboneliği sunucuyla eşitler; yeni izin istemez, yeni cihaz eklemez. */
export async function syncPushSubscription(): Promise<boolean> {
  try {
    const current = await currentSubscription();
    if (!current || Notification.permission !== "granted") return (covered = false);
    const { publicKey } = await api<{ publicKey: string | null }>("/api/push");
    if (!publicKey) return (covered = false); // sunucu gönderemez → cihaz içi bildirim devreye girsin
    await subscribeWithKey(current.reg, publicKey);
    return (covered = true);
  } catch {
    // Geçici ağ hatası: abonelik duruyorsa sunucunun gönderdiği varsayılır (çift bildirim olmasın)
    return (covered = Boolean(await currentSubscription().catch(() => null)));
  }
}

/** Bildirim izni verildikten sonra bu cihazı abone eder */
export async function enablePushSubscription(publicKey: string): Promise<void> {
  await navigator.serviceWorker.register("/sw.js");
  // Yeni kaydedilen service worker etkinleşmeden subscribe() hata verir
  await subscribeWithKey(await navigator.serviceWorker.ready, publicKey);
  covered = true;
}

export async function disablePushSubscription(): Promise<void> {
  const current = await currentSubscription();
  if (current) {
    await deleteEndpoint(current.sub);
    await current.sub.unsubscribe().catch(() => {});
  }
  covered = false;
}

/**
 * Çıkışta: bu cihaz artık hesabın hatırlatıcılarını almasın. Tarayıcı aboneliği
 * kalır, tekrar girişte syncPushSubscription onu yeni oturuma bağlar.
 */
export async function releasePushSubscription(): Promise<void> {
  const current = await currentSubscription().catch(() => null);
  if (current) await deleteEndpoint(current.sub);
  covered = null;
}

async function deleteEndpoint(sub: PushSubscription): Promise<void> {
  await api(`/api/push?endpoint=${encodeURIComponent(sub.endpoint)}`, { method: "DELETE" }).catch(() => {});
}
