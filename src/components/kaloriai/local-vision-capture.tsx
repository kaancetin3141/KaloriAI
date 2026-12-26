"use client";

/**
 * KaloriAI — Yerli Görü Yakalama (API'siz fotoğraf → kalori).
 *
 * Fotoğraf TARAYICUDA analiz edilir (src/lib/vision/features.ts): segmentasyon,
 * renk kümeleri, kenar dokusu. Sunucuya yalnızca ~1.5 KB'lık sayısal parmak
 * izi gider; eşleştirme imza veritabanı + öğrenilmiş parmak izleriyle yapılır.
 * Aday seçilince teyit ucu motoru "öğretir" ve sonuç, mevcut AiResultEditor
 * üzerinden deftere kaydedilir.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Camera,
  Check,
  Cpu,
  ImagePlus,
  Loader2,
  RotateCcw,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAppStore } from "@/stores/app-store";
import { DEFAULT_MEAL_TYPES } from "@/lib/calculations";
import { extractFeatures, type FoodFeatures } from "@/lib/vision/features";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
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
  confidence: number;
  alternatives: string[];
  share: number;
  vessel: string;
}

interface VisionResponse {
  items: VisionItem[];
  overallConfidence: number;
  lowConfidence: boolean;
  plateFound: boolean;
  plateFillRatio: number;
  learnedCount: number;
  notFood: boolean;
  notes: string[];
}

const fmtDate = (d: Date = new Date()) => d.toLocaleDateString("en-CA");
const MAX_EDGE = 192; // analiz çözünürlüğü — yeterli, anında hesaplanır

/** Blob → küçük canvas → RGBA → parmak izi (tamamen tarayıcıda). */
async function blobToFeatures(blob: Blob): Promise<FoodFeatures | null> {
  let bmp: ImageBitmap | null = null;
  try {
    bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
  const w = Math.max(24, Math.round(bmp.width * scale));
  const h = Math.max(24, Math.round(bmp.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    bmp.close();
    return null;
  }
  ctx.drawImage(bmp, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  bmp.close();
  return extractFeatures({ width: w, height: h, data: img.data });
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
  const [features, setFeatures] = useState<FoodFeatures | null>(null);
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
    setFeatures(null);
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

  // ── Analiz: parmak izi çıkar → sunucuda eşleştir ──
  const analyze = useMutation({
    mutationFn: async () => {
      if (!blob) throw new Error("no image");
      const f = await blobToFeatures(blob);
      if (!f) throw new Error("decode");
      setFeatures(f);
      return api<VisionResponse>("/api/vision/analyze-local", {
        body: { features: f, locale },
      });
    },
    onSuccess: (res) => setResult(res),
    onError: () => toast({ title: dict.ai.failed, variant: "destructive" }),
  });

  // ── Aday seçimi: teyit (öğren) + editöre aktar ──
  const pickItem = useCallback(
    async (item: VisionItem) => {
      if (!features) return;
      // Fire-and-forget teyit: motor aynı yemeği bir daha kolay tanır
      api("/api/vision/confirm", { body: { features, foodId: item.foodId } })
        .then(() => toast({ title: dict.vision.savedLearn }))
        .catch(() => undefined);

      setEditorResult({
        items: [
          {
            name: item.name,
            nameEn: item.nameEn,
            grams: item.grams,
            kcal: item.kcal,
            protein: item.protein,
            carbs: item.carbs,
            fat: item.fat,
            fiber: item.fiber,
            sugar: item.sugar,
            sodium: item.sodium,
            satFat: item.satFat,
            confidence: item.confidence,
            alternatives: item.alternatives,
          },
        ],
        overallConfidence: item.confidence,
        clarifyingQuestion: null,
      });
      setEditorOpen(true);
      onClose();
    },
    [features, dict, toast, onClose]
  );

  const fillPct = result ? Math.round(result.plateFillRatio * 100) : 0;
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
                {phase === "results" && result && (
                  <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
                    {result.plateFound ? (
                      <span className="rounded-full bg-background/80 px-2 py-0.5 text-[10px] font-medium text-muted-foreground backdrop-blur">
                        {dict.vision.plateFound} · {dict.vision.fillRatio.replace("{pct}", String(fillPct))}
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-600 backdrop-blur dark:text-amber-400">
                        {dict.vision.noPlate}
                      </span>
                    )}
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
                  {!result.notFood && result.items.length === 0 && (
                    <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400">
                      {dict.vision.lowConfidence}
                    </p>
                  )}
                  {result.items.length > 0 && (
                    <>
                      {result.lowConfidence && (
                        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400">
                          {dict.vision.lowConfidence}
                        </p>
                      )}
                      {result.notes.includes("multi_component") && (
                        <p className="flex items-center gap-1.5 rounded-lg bg-muted/70 p-2.5 text-[11px] text-muted-foreground">
                          <Cpu className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          {dict.vision.multi}
                        </p>
                      )}
                      <ul className="space-y-2" aria-label={dict.vision.results}>
                        {result.items.map((item, idx) => (
                          <motion.li
                            key={item.foodId}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.06 }}
                          >
                            <button
                              type="button"
                              onClick={() => pickItem(item)}
                              className="group flex w-full items-center gap-3 rounded-xl border border-border/70 bg-card/60 p-3 text-left transition-all hover:border-primary/40 hover:bg-card active:scale-[0.99]"
                            >
                              <span
                                className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-muted text-2xl"
                                aria-hidden
                              >
                                {item.emoji}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-1.5">
                                  <span className="truncate text-sm font-semibold text-foreground">
                                    {item.name}
                                  </span>
                                  {item.share < 1 && (
                                    <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] font-medium text-primary">
                                      {dict.vision.multiHint} %{Math.round(item.share * 100)}
                                    </span>
                                  )}
                                </span>
                                <span className="mt-0.5 block text-xs text-muted-foreground">
                                  ~{item.grams} g · {item.kcal} kcal · P {item.protein} / K {item.carbs} / Y {item.fat}
                                </span>
                                <span className="mt-1.5 flex items-center gap-2">
                                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                                    <motion.span
                                      initial={{ width: 0 }}
                                      animate={{ width: `${Math.round(item.confidence * 100)}%` }}
                                      transition={{ duration: 0.5, delay: 0.1 + idx * 0.06 }}
                                      className={cn(
                                        "block h-full rounded-full",
                                        item.confidence >= 0.7
                                          ? "bg-emerald-500"
                                          : item.confidence >= 0.45
                                            ? "bg-amber-500"
                                            : "bg-destructive/70"
                                      )}
                                    />
                                  </span>
                                  <span className="text-[10px] font-medium text-muted-foreground">
                                    {dict.vision.confidence} %{Math.round(item.confidence * 100)}
                                  </span>
                                </span>
                              </span>
                              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                                <Check className="h-4 w-4" aria-hidden />
                              </span>
                            </button>
                          </motion.li>
                        ))}
                      </ul>
                    </>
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

                  {result.learnedCount > 0 && (
                    <p className="text-center text-[10px] text-muted-foreground">
                      {dict.vision.learnedNote.replace("{n}", String(result.learnedCount))}
                    </p>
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
