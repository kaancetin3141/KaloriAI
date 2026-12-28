"use client";

/**
 * KaloriAI — Yerli Görü Yakalama (API'siz fotoğraf → kalori).
 *
 * Fotoğraf TARAYICIDA tanınır (src/lib/vision/engine.ts); sunucuya yalnızca
 * aday adları ve sayısal özet gider. Kullanıcı tabaktaki yemekleri işaretler,
 * porsiyonu seçer ve sonuç AiResultEditor üzerinden deftere kaydedilir.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Camera,
  Check,
  ImagePlus,
  Loader2,
  RotateCcw,
  ScanFace,
  Search,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAppStore } from "@/stores/app-store";
import { DEFAULT_MEAL_TYPES } from "@/lib/calculations";
import { loadEngine, recognize } from "@/lib/vision/engine";
import { PORTION_SIZES, type PortionSize, type Prediction } from "@/lib/vision/predict";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { AiResultEditor, type AiEditorResult } from "@/components/kaloriai/ai-result-editor";

interface VisionItem {
  foodId: string;
  name: string;
  nameEn: string | null;
  emoji: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
  satFat: number;
  /** Katalogdan elle seçilende yok */
  confidence?: number;
}

interface VisionResponse {
  items: VisionItem[];
  lowConfidence: boolean;
  notFood: boolean;
}

interface CatalogFood {
  id: string;
  name: string;
  nameEn: string | null;
  source: string;
  kcal100: number;
  protein100: number;
  carb100: number;
  fat100: number;
  fiber100: number;
  sugar100: number;
  sodium100: number;
  satFat100: number;
  servings: { grams: number }[];
}

const fmtDate = (d: Date = new Date()) => d.toLocaleDateString("en-CA");
const r1 = (x: number) => Math.round(x * 10) / 10;

/** Besin değerlerini k katına ölçekler (porsiyon boyu) */
function scaleItem(it: VisionItem, k: number): VisionItem {
  return {
    ...it,
    grams: Math.round(it.grams * k),
    kcal: Math.round(it.kcal * k),
    protein: r1(it.protein * k),
    carbs: r1(it.carbs * k),
    fat: r1(it.fat * k),
    fiber: r1(it.fiber * k),
    sugar: r1(it.sugar * k),
    sodium: Math.round(it.sodium * k),
    satFat: r1(it.satFat * k),
  };
}

function fromCatalog(f: CatalogFood, locale: string): VisionItem {
  return scaleItem(
    {
      foodId: f.id,
      name: locale === "en" && f.nameEn ? f.nameEn : f.name,
      nameEn: f.nameEn,
      emoji: "🍽️",
      grams: 100,
      kcal: f.kcal100,
      protein: f.protein100,
      carbs: f.carb100,
      fat: f.fat100,
      fiber: f.fiber100,
      sugar: f.sugar100,
      sodium: f.sodium100,
      satFat: f.satFat100,
    },
    (f.servings[0]?.grams ?? 100) / 100
  );
}

export function LocalVisionCapture({
  open,
  onClose,
  defaultMealType,
}: {
  open: boolean;
  onClose: () => void;
  defaultMealType?: string;
}) {
  const { dict, locale } = useAppStore();
  const { toast } = useToast();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState(false);
  const [meal, setMeal] = useState<string>(
    defaultMealType && (DEFAULT_MEAL_TYPES as readonly string[]).includes(defaultMealType)
      ? defaultMealType
      : "breakfast"
  );
  const [result, setResult] = useState<VisionResponse | null>(null);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [added, setAdded] = useState<VisionItem[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [portion, setPortion] = useState<PortionSize>("normal");
  const [query, setQuery] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorResult, setEditorResult] = useState<AiEditorResult | null>(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const setPreview = useCallback((b: Blob | null) => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = b ? URL.createObjectURL(b) : null;
    setPreviewUrl(previewUrlRef.current);
  }, []);

  useEffect(
    () => () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      stopCamera();
    },
    [stopCamera]
  );

  // Ekran açılınca motoru önden indir; hata olursa analizde yeniden denenir
  useEffect(() => {
    if (open) loadEngine().catch(() => undefined);
  }, [open]);

  useEffect(() => {
    if (!open || blob) return;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        setCameraError(false);
      })
      .catch(() => {
        if (!cancelled) setCameraError(true);
      });
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, blob, stopCamera]);

  const retake = useCallback(() => {
    setPreview(null);
    setBlob(null);
    setResult(null);
    setPrediction(null);
    setAdded([]);
    setSelected([]);
    setPortion("normal");
    setQuery("");
  }, [setPreview]);

  const applyBlob = useCallback(
    (b: Blob) => {
      retake();
      setPreview(b);
      setBlob(b);
    },
    [retake, setPreview]
  );

  const captureFrame = useCallback(() => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(
      (b) => {
        if (b) {
          applyBlob(b);
          stopCamera();
        }
      },
      "image/jpeg",
      0.92
    );
  }, [applyBlob, stopCamera]);

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      applyBlob(f);
      stopCamera();
    }
    e.target.value = "";
  };

  // ── Analiz: cihazda tanı → sunucuda kaloriye çevir ──
  const analyze = useMutation({
    mutationFn: async () => {
      if (!blob) throw new Error("no image");
      const p = await recognize(blob);
      setPrediction(p);
      return api<VisionResponse>("/api/vision/analyze-local", {
        body: { prediction: p, locale },
      });
    },
    onSuccess: (res) => {
      setResult(res);
      // Emin değilse önden seçme: yanlış yemek fark edilmeden kaydedilmesin
      setSelected(res.items.length > 0 && !res.lowConfidence ? [res.items[0].foodId] : []);
    },
    onError: () => toast({ title: dict.ai.failed, variant: "destructive" }),
  });

  // ── Listede yoksa katalogdan seçme ──
  const q = query.trim();
  const search = useQuery({
    queryKey: ["vision-food-search", q],
    queryFn: () =>
      api<{ foods: CatalogFood[] }>(`/api/foods/search?q=${encodeURIComponent(q)}&limit=6`),
    enabled: open && q.length >= 2,
    staleTime: 60_000,
  });

  const choices = [...added, ...(result?.items ?? [])];
  const factor = PORTION_SIZES[portion];

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const addFromCatalog = (f: CatalogFood) => {
    if (!choices.some((c) => c.foodId === f.id)) setAdded((a) => [fromCatalog(f, locale), ...a]);
    setSelected((s) => (s.includes(f.id) ? s : [...s, f.id]));
    setQuery("");
  };

  // ── Seçilenleri düzenleyiciye aktar + tahmin yanlışsa düzeltmeyi öğret ──
  const confirmSelection = () => {
    const picked = choices.filter((c) => selected.includes(c.foodId));
    if (picked.length === 0) return;
    // Özet fotoğrafın tamamına aittir; birden çok yemek seçildiyse hiçbirini tek başına anlatmaz
    const corrected = picked.length === 1 && picked[0].foodId !== result?.items[0]?.foodId;
    if (prediction && corrected && !picked[0].foodId.startsWith("off_")) {
      api("/api/vision/confirm", {
        body: { embedding: prediction.embedding, foodId: picked[0].foodId },
      }).catch(() => undefined);
    }
    setEditorResult({
      items: picked.map((p) => {
        const s = scaleItem(p, factor);
        return { ...s, confidence: p.confidence ?? 1, alternatives: [] };
      }),
      overallConfidence: Math.min(...picked.map((p) => p.confidence ?? 1)),
      clarifyingQuestion: null,
    });
    setEditorOpen(true);
    onClose();
    retake();
  };

  const phase: "capture" | "preview" | "results" =
    !blob ? "capture" : result ? "results" : "preview";

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(v) => {
          if (!v) {
            onClose();
            retake();
            setCameraError(false);
          }
        }}
      >
        <DialogContent className="max-h-[92vh] overflow-y-auto kai-scroll sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                <Zap className="h-3 w-3" aria-hidden />
                {dict.vision.engineBadge}
              </span>
              <span>{dict.vision.title}</span>
            </DialogTitle>
            <DialogDescription>{dict.vision.sub}</DialogDescription>
          </DialogHeader>

          {phase === "capture" && (
            <div className="space-y-3">
              <div className={cn("relative overflow-hidden rounded-xl bg-black", cameraError && "hidden")}>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="aspect-[4/3] w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-black/50 to-transparent pb-3 pt-8">
                  <button
                    type="button"
                    onClick={captureFrame}
                    aria-label={dict.vision.title}
                    className="flex h-14 w-14 items-center justify-center rounded-full bg-white/95 text-black shadow-lg transition-transform hover:scale-105 active:scale-95"
                  >
                    <Camera className="h-6 w-6" aria-hidden />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex min-h-[88px] w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-4 text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
              >
                <ImagePlus className="h-6 w-6" aria-hidden />
                <span className="text-xs">{dict.ai.camIframeHint.split("—")[0].trim()}</span>
              </button>
              {cameraError && (
                <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-600 dark:text-amber-400">
                  {dict.ai.camIframeHint}
                </p>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={onFile}
                aria-label={dict.vision.title}
              />
              <p className="flex items-start gap-1.5 rounded-lg bg-muted/60 p-2.5 text-[11px] leading-snug text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
                {dict.vision.privacy}
              </p>
            </div>
          )}

          {(phase === "preview" || phase === "results") && (
            <div className="space-y-3">
              {/* Önizleme + analiz overlay */}
              <div className="relative overflow-hidden rounded-xl bg-muted">
                <img
                  src={previewUrl ?? ""}
                  alt={dict.vision.title}
                  className="aspect-[4/3] w-full object-cover"
                />
                {analyze.isPending && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/80 backdrop-blur-sm">
                    <ScanFace className="h-10 w-10 animate-pulse text-primary" aria-hidden />
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      {dict.vision.analyzing}
                    </div>
                  </div>
                )}
              </div>

              {/* Sonuçlar */}
              {phase === "results" && result && (
                <div className="space-y-2.5">
                  {result.notFood && (
                    <p className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                      {dict.vision.notFood}
                    </p>
                  )}
                  {!result.notFood && result.lowConfidence && (
                    <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400">
                      {dict.vision.lowConfidence}
                    </p>
                  )}
                  {choices.length > 0 && (
                    <>
                      <p className="text-xs text-muted-foreground">{dict.vision.pickHint}</p>
                      <ul className="space-y-2" aria-label={dict.vision.results}>
                        {choices.map((base, idx) => {
                          const item = scaleItem(base, factor);
                          const on = selected.includes(item.foodId);
                          return (
                            <motion.li
                              key={item.foodId}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: idx * 0.04 }}
                            >
                              <button
                                type="button"
                                aria-pressed={on}
                                onClick={() => toggle(item.foodId)}
                                className={cn(
                                  "flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-all active:scale-[0.99]",
                                  on
                                    ? "border-primary bg-primary/5"
                                    : "border-border/70 bg-card/60 hover:border-primary/40"
                                )}
                              >
                                <span
                                  className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted text-xl"
                                  aria-hidden
                                >
                                  {item.emoji}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="flex items-baseline gap-2">
                                    <span className="truncate text-sm font-semibold text-foreground">
                                      {item.name}
                                    </span>
                                    {item.confidence !== undefined && (
                                      <span className="shrink-0 text-[11px] text-muted-foreground">
                                        %{Math.round(item.confidence * 100)}
                                      </span>
                                    )}
                                  </span>
                                  <span className="mt-0.5 block text-xs text-muted-foreground">
                                    ~{item.grams} g · {item.kcal} kcal · P {item.protein} / K {item.carbs} / Y {item.fat}
                                  </span>
                                </span>
                                <span
                                  className={cn(
                                    "grid h-7 w-7 shrink-0 place-items-center rounded-full border",
                                    on
                                      ? "border-primary bg-primary text-primary-foreground"
                                      : "border-border text-transparent"
                                  )}
                                >
                                  <Check className="h-4 w-4" aria-hidden />
                                </span>
                              </button>
                            </motion.li>
                          );
                        })}
                      </ul>
                    </>
                  )}

                  {/* Listede yok mu? → katalogda ara */}
                  <div className="space-y-1.5">
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                        aria-hidden
                      />
                      <Input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={dict.vision.manualPick}
                        aria-label={dict.vision.manualPick}
                        className="min-h-[44px] pl-9"
                      />
                    </div>
                    {q.length >= 2 && (search.data?.foods.length ?? 0) > 0 && (
                      <ul className="overflow-hidden rounded-xl border">
                        {search.data?.foods.map((f) => (
                          <li key={f.id} className="border-b last:border-b-0">
                            <button
                              type="button"
                              onClick={() => addFromCatalog(f)}
                              className="flex min-h-[44px] w-full items-center justify-between gap-3 px-3 text-left text-sm hover:bg-muted/60"
                            >
                              <span className="truncate">
                                {locale === "en" && f.nameEn ? f.nameEn : f.name}
                              </span>
                              <span className="shrink-0 text-xs text-muted-foreground">
                                {f.kcal100} kcal / 100 g
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Porsiyon: fotoğraftan gram ölçülemez, kullanıcı söyler */}
                  {choices.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs text-muted-foreground">{dict.vision.portionHint}</p>
                      <div className="grid grid-cols-3 gap-2" role="group" aria-label={dict.vision.portionHint}>
                        {(Object.keys(PORTION_SIZES) as PortionSize[]).map((s) => (
                          <Button
                            key={s}
                            type="button"
                            variant={portion === s ? "default" : "outline"}
                            aria-pressed={portion === s}
                            onClick={() => setPortion(s)}
                            className="min-h-[44px]"
                          >
                            {dict.vision.portions[s]}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Öğün + yeniden çek */}
                  <div className="flex items-center gap-2">
                    <Select value={meal} onValueChange={setMeal}>
                      <SelectTrigger className="min-h-[44px] flex-1" aria-label={dict.diary.addTo}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DEFAULT_MEAL_TYPES.map((m) => (
                          <SelectItem key={m} value={m}>
                            {dict.today[m]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => {
                        analyze.reset();
                        retake();
                      }}
                      aria-label={dict.vision.again}
                      className="h-11 w-11 shrink-0"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden />
                    </Button>
                  </div>

                  {choices.length > 0 && (
                    <Button
                      onClick={confirmSelection}
                      disabled={selected.length === 0}
                      className="min-h-[44px] w-full gap-2"
                    >
                      <Check className="h-4 w-4" aria-hidden />
                      {selected.length > 0
                        ? dict.vision.addSelected.replace(
                            "{kcal}",
                            String(
                              choices
                                .filter((c) => selected.includes(c.foodId))
                                .reduce((a, c) => a + Math.round(c.kcal * factor), 0)
                            )
                          )
                        : dict.vision.selectFirst}
                    </Button>
                  )}
                </div>
              )}

              {/* Analiz butonu (önizleme aşaması) */}
              {phase === "preview" && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Select value={meal} onValueChange={setMeal}>
                      <SelectTrigger className="min-h-[44px] flex-1" aria-label={dict.diary.addTo}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DEFAULT_MEAL_TYPES.map((m) => (
                          <SelectItem key={m} value={m}>
                            {dict.today[m]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={retake}
                      aria-label={dict.common.back}
                      className="h-11 w-11 shrink-0"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden />
                    </Button>
                  </div>
                  <Button
                    onClick={() => analyze.mutate()}
                    disabled={analyze.isPending}
                    className="min-h-[44px] w-full gap-2"
                  >
                    {analyze.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    ) : (
                      <Sparkles className="h-4 w-4" aria-hidden />
                    )}
                    {dict.today.analyze}
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {editorResult && (
        <AiResultEditor
          open={editorOpen}
          onClose={() => {
            setEditorOpen(false);
            setEditorResult(null);
          }}
          result={editorResult}
          mealType={meal}
          date={fmtDate()}
        />
      )}
    </>
  );
}
