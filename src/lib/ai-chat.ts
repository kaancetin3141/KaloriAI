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

/** Ücretsiz modeller, deneme sırasıyla: biri doluysa beklemeden sıradakine geçilir */
const TEXT_MODELS = "glm-4.7-flash,glm-4.5-flash,glm-4.6v-flash";
const VISION_MODELS = "glm-4.6v-flash";
/** Hepsi doluysa listenin baştan kaç kez deneneceği */
const ROUNDS = 3;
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
  let models = ((vision ? process.env.ZAI_VISION_MODEL : process.env.ZAI_TEXT_MODEL) || (vision ? VISION_MODELS : TEXT_MODELS))
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const url = `${process.env.ZAI_BASE_URL || "https://api.z.ai/api/paas/v4"}/chat/completions`;
  // Bütün denemeler tek süreyi paylaşır: istemci 100 sn sonra beklemeyi bırakıyor
  const signal = AbortSignal.timeout(90_000);

  let busy = false;

  for (let round = 1; models.length > 0 && round <= ROUNDS; round++) {
    if (round > 1) await new Promise((r) => setTimeout(r, (round - 1) * Number(process.env.ZAI_RETRY_MS || 2500)));
    const retry: string[] = [];
    for (const model of models) {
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
      console.error(`[ai] ${model}: HTTP ${res.status} ${code} ${data?.error?.message ?? ""}`);
      if (res.status === 401) throw new ApiError("AI_FAILED", 502); // anahtar geçersiz, model değiştirmek işe yaramaz
      if (res.status === 429) busy = true;
      if (TRANSIENT.has(code)) retry.push(model);
    }
    models = retry;
  }
  throw busy ? new ApiError("AI_BUSY", 503) : new ApiError("AI_FAILED", 502);
}
