import { ApiError } from "@/lib/auth";

/**
 * Z.ai sohbet bağlantısı (yalnız sunucu). Anahtar .env'deki ZAI_API_KEY'dir;
 * deploy/kaloriai-ai-kur.sh ekler ve dener. Belge: https://docs.z.ai
 */
type Part = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
export interface AiMessage {
  role: "system" | "user" | "assistant";
  content: string | Part[];
}

const TRIES = 3;
/** Kısa süreli yoğunluk: 1302 istek sıklığı, 1305 servis dolu */
const TRANSIENT = new Set(["1302", "1305"]);

export function aiConfigured(): boolean {
  return Boolean(process.env.ZAI_API_KEY);
}

/** Modelin yanıt metni. Hatalar: AI_NOT_CONFIGURED, AI_BUSY, AI_TIMEOUT, AI_FAILED */
export async function aiChat(messages: AiMessage[]): Promise<string> {
  const key = process.env.ZAI_API_KEY;
  if (!key) throw new ApiError("AI_NOT_CONFIGURED", 503);
  const vision = messages.some((m) => typeof m.content !== "string");
  const model = vision ? process.env.ZAI_VISION_MODEL || "glm-4.6v-flash" : process.env.ZAI_TEXT_MODEL || "glm-4.7-flash";
  const url = `${process.env.ZAI_BASE_URL || "https://api.z.ai/api/paas/v4"}/chat/completions`;
  // Bütün denemeler tek süreyi paylaşır: istemci 100 sn sonra beklemeyi bırakıyor
  const signal = AbortSignal.timeout(90_000);

  for (let attempt = 1; ; attempt++) {
    let res: Response;
    let data: { choices?: { message?: { content?: string } }[]; error?: { code?: string | number; message?: string } } | null;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        // 16 bin: haftalık plan yarıda kesilmesin
        body: JSON.stringify({ model, messages, thinking: { type: "disabled" }, max_tokens: vision ? 4096 : 16384 }),
        signal,
      });
      data = await res.json().catch(() => null);
    } catch (err) {
      if (signal.aborted) throw new ApiError("AI_TIMEOUT", 504);
      console.error("[ai] Z.ai'ye ulaşılamadı:", (err as Error).message);
      throw new ApiError("AI_FAILED", 502);
    }

    if (res.ok) {
      const content = data?.choices?.[0]?.message?.content?.trim();
      if (!content) throw new ApiError("AI_FAILED", 502);
      return content;
    }
    const code = String(data?.error?.code ?? "");
    if (res.status === 429 && TRANSIENT.has(code) && attempt < TRIES) {
      await new Promise((r) => setTimeout(r, attempt * Number(process.env.ZAI_RETRY_MS || 2500)));
      continue;
    }
    console.error(`[ai] ${model}: HTTP ${res.status} ${code} ${data?.error?.message ?? ""}`);
    throw res.status === 429 ? new ApiError("AI_BUSY", 503) : new ApiError("AI_FAILED", 502);
  }
}
