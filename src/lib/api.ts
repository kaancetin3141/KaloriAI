"use client";

import {
  editPending,
  enqueue,
  isCacheable,
  isPendingItem,
  isQueueable,
  newOpId,
  pendingOps,
  savedResponse,
  saveResponse,
  setOffline,
  useOffline,
  withPending,
} from "@/lib/offline";
import type { DiaryResponse, LogItem } from "@/lib/types";

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(code: string, status: number) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

type ApiOptions = { method?: string; body?: unknown; form?: FormData; timeoutMs?: number };

/** Defterde bekleyen (henüz gönderilmemiş) kayıtlar da görünsün */
const present = <T>(path: string, data: unknown): T =>
  (path.startsWith("/api/diary?") ? withPending(data as DiaryResponse, pendingOps(useOffline.getState())) : data) as T;

export async function api<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  const method = opts.method || (opts.body || opts.form ? "POST" : "GET");

  // Bekleyen kaydın düzenlenmesi ve silinmesi telefonda kalır
  if (path.startsWith("/api/diary/item")) {
    const id = method === "DELETE" ? new URL(path, "http://x").searchParams.get("id") : (opts.body as { id?: string })?.id;
    if (id && isPendingItem(id)) {
      if (!editPending(id, method === "DELETE" ? undefined : (opts.body as Partial<LogItem>))) throw new ApiError("NOT_FOUND", 404);
      return { ok: true } as T;
    }
  }

  const opId = isQueueable(method, path) ? newOpId() : undefined;
  const cacheable = isCacheable(method, path);
  const init: RequestInit = { method };
  if (opts.form) {
    init.body = opts.form;
  } else if (opts.body !== undefined) {
    init.headers = { "Content-Type": "application/json", ...(opId ? { "Idempotency-Key": opId } : {}) };
    init.body = JSON.stringify(opts.body);
  }
  // İstek asla sonsuza kadar askıda kalmasın: taşınabilir timeout (AbortSignal.timeout
  // tüm modern tarayıcılarda desteklenir). Süre dolarsa TimeoutError fırlar → çağıran
  // taraf bunu ağ hatası olarak görür. Çekmeyen yerde telefondaki yedeğe geçilebilen
  // isteklerin kendi sınırı vardır.
  const timeoutMs = opts.timeoutMs ?? (opId || cacheable ? 15_000 : undefined);
  if (timeoutMs) init.signal = AbortSignal.timeout(timeoutMs);

  let res: Response;
  try {
    res = await fetch(path, init);
  } catch (e) {
    setOffline(true);
    return withoutNetwork<T>(path, method, opId, opts.body, e);
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  if (!res.ok) {
    const code = (data as { error?: string })?.error;
    const err = new ApiError(code || `HTTP_${res.status}`, res.status);
    // Uygulamanın değil önündeki sunucunun yanıtı: uygulama yeniden başlıyor, bağlantı yok gibi davran
    if (!code && res.status >= 502 && res.status <= 504) return withoutNetwork<T>(path, method, opId, opts.body, err);
    throw err;
  }
  setOffline(false);
  if (cacheable) void saveResponse(path, data);
  return present<T>(path, data);
}

async function withoutNetwork<T>(path: string, method: string, opId: string | undefined, body: unknown, cause: unknown): Promise<T> {
  if (opId && enqueue(opId, path, body)) return { ok: true, queued: true } as T;
  if (method === "GET") {
    const saved = await savedResponse(path);
    if (saved !== undefined) return present<T>(path, saved);
  }
  throw cause;
}
