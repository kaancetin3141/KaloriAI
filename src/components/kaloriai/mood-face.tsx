import { useId } from "react";

export const MOODS = ["great", "good", "okay", "low", "bad"] as const;
export type Mood = (typeof MOODS)[number];

export function isMood(v: string | null | undefined): v is Mood {
  return !!v && (MOODS as readonly string[]).includes(v);
}

const TONE: Record<Mood, [light: string, dark: string]> = {
  great: ["#6ee7a0", "#12a150"],
  good: ["#b7e36a", "#5fa320"],
  okay: ["#fde047", "#d99a06"],
  low: ["#fdba74", "#e0701a"],
  bad: ["#fda4af", "#dc3651"],
};
const INK = "#2b2118";

/** Ruh hâli yüzleri: uygulamaya özel, ışıklı ve hacimli çizim. */
export function MoodFace({ mood, className, label }: { mood: Mood; className?: string; label?: string }) {
  const id = useId();
  const [light, dark] = TONE[mood];
  const eye = (cx: number) =>
    mood === "great" ? (
      <path key={cx} d={`M${cx - 4} 21.500q4-6 8 0`} stroke={INK} strokeWidth="2.600" strokeLinecap="round" fill="none" />
    ) : mood === "bad" ? (
      <path key={cx} d={cx < 24 ? "M13.500 17.500l6.500 3.500-6.500 3" : "M34.500 17.500l-6.500 3.500 6.500 3"} stroke={INK} strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    ) : (
      <g key={cx}>
        <ellipse cx={cx} cy="20" rx="2.500" ry="3.300" fill={INK} />
        <circle cx={cx + 0.8} cy="18.800" r=".9" fill="#fff" />
      </g>
    );
  return (
    <svg viewBox="0 0 48 48" className={className} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <radialGradient id={id} cx=".36" cy=".26" r=".85">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
      </defs>
      <circle cx="24" cy="24" r="21" fill={`url(#${id})`} />
      <ellipse cx="18" cy="10.500" rx="9" ry="4" fill="#fff" opacity=".38" transform="rotate(-18 18 10.500)" />
      {eye(16.5)}
      {eye(31.5)}
      {mood === "great" && (
        <>
          <path d="M13.500 27.500h21a10.500 10 0 0 1-21 0z" fill={INK} />
          <path d="M18 34.800a7.500 5.500 0 0 1 12 0 10.500 10 0 0 1-12 0z" fill="#f0616d" />
        </>
      )}
      {mood === "good" && <path d="M15.500 28.500q8.500 8.500 17 0" stroke={INK} strokeWidth="2.800" strokeLinecap="round" fill="none" />}
      {mood === "okay" && <path d="M17 31h14" stroke={INK} strokeWidth="2.800" strokeLinecap="round" />}
      {mood === "low" && <path d="M17 33.500q7-6 14-1.500" stroke={INK} strokeWidth="2.800" strokeLinecap="round" fill="none" />}
      {mood === "bad" && <path d="M15.500 34.500q2.800-4.500 5.600 0t5.700 0 5.700 0" stroke={INK} strokeWidth="2.600" strokeLinecap="round" fill="none" />}
    </svg>
  );
}
