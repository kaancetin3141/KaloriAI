"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, ChevronRight, CircleCheck, CircleX, GraduationCap, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { LESSONS, LESSON_SOURCES, nextLesson, parseLessons, type Lesson } from "@/lib/lessons";
import type { ProgressSummary } from "@/lib/types";
import { useAppStore } from "@/stores/app-store";
import { cn } from "@/lib/utils";

const art = (l: Lesson) => `/art/ders/${l.art}.webp`;

/** Bugün ekranındaki sıradaki ders ve bütün derslerin listesi */
export function LessonCard({
  lessonsDone,
  byDate,
  proteinTarget,
  diet,
}: {
  lessonsDone: string | undefined;
  byDate: ProgressSummary["byDate"];
  proteinTarget: number;
  diet?: string | null;
}) {
  const { dict, locale } = useAppStore();
  const d = dict.lessons;
  const [listOpen, setListOpen] = useState(false);
  const [reading, setReading] = useState<Lesson | null>(null);

  const done = parseLessons(lessonsDone);
  const logged = byDate.filter((x) => x.kcal > 0);
  const avg = (k: "fiber" | "protein") => (logged.length >= 3 ? logged.reduce((a, x) => a + x[k], 0) / logged.length : null);
  const next = nextLesson(done, { avgFiber: avg("fiber"), avgProtein: avg("protein"), proteinTarget, diet });
  const count = d.count.replace("{n}", String(done.length)).replace("{t}", String(LESSONS.length));

  return (
    <Card className="kai-card-hover gap-0 overflow-hidden p-0">
      {next && (
        <button
          type="button"
          onClick={() => setReading(next)}
          className="flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          { }
          <img src={art(next)} alt="" width={80} height={80} loading="lazy" className="h-20 w-20 shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-medium text-primary">{d.today}</span>
            <span className="mt-0.5 block text-base font-semibold leading-snug">{next.title[locale]}</span>
            <span className="mt-1 block text-xs text-muted-foreground">{d.duration}</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      )}
      <button
        type="button"
        onClick={() => setListOpen(true)}
        className={cn("flex min-h-[44px] w-full items-center gap-2 px-4 py-2 text-left text-sm transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", next && "border-t")}
      >
        <GraduationCap className="h-4 w-4 shrink-0 text-primary" aria-hidden />
        <span className="flex-1 font-medium">{next ? d.all : d.allDone}</span>
        <span className="text-xs tabular-nums text-muted-foreground">{count}</span>
      </button>

      <Dialog open={listOpen} onOpenChange={setListOpen}>
        <DialogContent className="flex max-h-[88vh] flex-col gap-0 p-0 sm:max-w-lg">
          <DialogHeader className="p-4 pb-3 pr-12 text-left">
            <DialogTitle>{d.title}</DialogTitle>
            <DialogDescription>{count}</DialogDescription>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={d.title} aria-valuemin={0} aria-valuemax={LESSONS.length} aria-valuenow={done.length}>
              <div className="h-full rounded-full bg-primary" style={{ width: `${(done.length / LESSONS.length) * 100}%` }} />
            </div>
          </DialogHeader>
          <ul className="kai-scroll grid min-h-0 flex-1 grid-cols-2 gap-2.5 overflow-y-auto p-4 pt-1 sm:grid-cols-3">
            {LESSONS.map((l) => {
              const ok = done.includes(l.id);
              return (
                <li key={l.id}>
                  <button
                    type="button"
                    onClick={() => setReading(l)}
                    aria-label={ok ? `${l.title[locale]}, ${d.finished}` : l.title[locale]}
                    className={cn(
                      "relative flex h-full w-full flex-col items-center gap-1 rounded-2xl border bg-card p-3 text-center transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      ok && "border-primary/40"
                    )}
                  >
                    { }
                    <img src={art(l)} alt="" width={88} height={88} loading="lazy" className="h-22 w-22" />
                    <span className="text-sm font-medium leading-snug">{l.title[locale]}</span>
                    {ok && (
                      <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground" aria-hidden>
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>

      {reading && <LessonReader key={reading.id} lesson={reading} onClose={() => setReading(null)} />}
    </Card>
  );
}

/** Tam ekran ders: kartlar, ardından tek soru */
function LessonReader({ lesson, onClose }: { lesson: Lesson; onClose: () => void }) {
  const { dict, locale } = useAppStore();
  const d = dict.lessons;
  const qc = useQueryClient();
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const { cards, quiz } = lesson;
  const asking = step === cards.length;
  const correct = picked === quiz.answer;
  const source = lesson.source && LESSON_SOURCES[lesson.source];

  const finish = useMutation({
    mutationFn: () => api("/api/lessons", { body: { id: lesson.id } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["diary"] });
      onClose();
    },
    onError: () => toast({ title: dict.common.error, variant: "destructive" }),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="inset-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 sm:max-w-none"
        style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto flex w-full max-w-xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-base">{lesson.title[locale]}</DialogTitle>
            <DialogDescription>
              {asking ? d.question : d.card.replace("{i}", String(step + 1)).replace("{n}", String(cards.length))}
            </DialogDescription>
          </div>
          <Button variant="ghost" size="icon" className="h-11 w-11 rounded-full" onClick={onClose} aria-label={dict.common.close}>
            <X className="h-5 w-5" aria-hidden />
          </Button>
        </div>
        <div className="mx-auto flex w-full max-w-xl gap-1 px-4" aria-hidden>
          {Array.from({ length: cards.length + 1 }, (_, k) => (
            <span key={k} className={cn("h-1.5 flex-1 rounded-full transition-colors", k <= step ? "bg-primary" : "bg-muted")} />
          ))}
        </div>

        <div className="kai-scroll flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-6" aria-live="polite">
          <div key={step} className="mx-auto my-auto w-full max-w-md animate-in fade-in slide-in-from-right-4 duration-300 motion-reduce:animate-none">
            {asking ? (
              <>
                <h2 className="text-xl font-semibold leading-snug">{quiz.q[locale]}</h2>
                <div className="mt-5 space-y-2.5">
                  {quiz.options.map((o, k) => {
                    const right = picked !== null && k === quiz.answer;
                    const wrong = picked === k && !correct;
                    return (
                      <button
                        key={k}
                        type="button"
                        disabled={picked !== null}
                        onClick={() => setPicked(k)}
                        className={cn(
                          "flex min-h-[52px] w-full items-center gap-3 rounded-xl border bg-card px-4 py-3 text-left text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          picked === null && "hover:border-primary/50 hover:bg-accent/40",
                          right && "border-primary bg-primary/10",
                          wrong && "border-destructive bg-destructive/10",
                          picked !== null && !right && !wrong && "opacity-60"
                        )}
                      >
                        <span className="flex-1">{o[locale]}</span>
                        {right && <CircleCheck className="h-5 w-5 shrink-0 text-primary" aria-label={d.right} />}
                        {wrong && <CircleX className="h-5 w-5 shrink-0 text-destructive" aria-label={d.wrong} />}
                      </button>
                    );
                  })}
                </div>
                {picked !== null && (
                  <div className="mt-5 text-base leading-relaxed animate-in fade-in duration-300 motion-reduce:animate-none">
                    <p className="font-semibold">{correct ? d.right : d.wrong}</p>
                    <p className="mt-1 text-muted-foreground">{quiz.why[locale]}</p>
                    {source && (
                      <p className="mt-3 text-sm">
                        {d.source}{" "}
                        <a href={source.url} target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-2">
                          {source.name[locale]}
                        </a>
                      </p>
                    )}
                    <p className="mt-3 text-xs text-muted-foreground">{d.note}</p>
                  </div>
                )}
              </>
            ) : (
              <>
                {step === 0 && (
                   
                  <img src={art(lesson)} alt="" width={224} height={224} className="mx-auto mb-6 h-56 w-56" />
                )}
                <h2 className="text-2xl font-bold leading-tight tracking-tight">{cards[step].title[locale]}</h2>
                <p className="mt-3 text-lg leading-relaxed text-foreground/85">{cards[step].text[locale]}</p>
              </>
            )}
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-xl gap-3 px-4 pb-4 pt-2">
          <Button variant="outline" className="h-14 w-14 shrink-0" disabled={step === 0} onClick={() => setStep((s) => s - 1)} aria-label={dict.common.back}>
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </Button>
          {asking ? (
            <Button className="h-14 flex-1 text-base" disabled={picked === null || finish.isPending} onClick={() => finish.mutate()}>
              <Check className="h-5 w-5" aria-hidden />
              {d.finish}
            </Button>
          ) : (
            <Button className="h-14 flex-1 text-base" onClick={() => setStep((s) => s + 1)}>
              {step === cards.length - 1 ? d.toQuestion : dict.common.next}
              <ArrowRight className="h-5 w-5" aria-hidden />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
