import type { LibraryRecipe } from "@/lib/recipe-library";

/** Aynı tarif her zaman aynı süslemeyi alsın. */
function seeded(id: string): () => number {
  let seed = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

/** Tarife göre renklenen, tekrarlanabilir küçük yemek çizimi (fotoğraf yerine). */
export function DishArt({ id, art, className }: { id: string; art: LibraryRecipe["art"]; className?: string }) {
  const [base, main, garnish] = art.colors;
  const rnd = seeded(id);
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const scatter = (n: number, cx: number, cy: number, rx: number, ry: number) =>
    Array.from({ length: n }, (_, k) => {
      const a = (k / n) * Math.PI * 2 + rnd() * 0.7;
      const d = 0.25 + rnd() * 0.65;
      return { x: r1(cx + Math.cos(a) * rx * d), y: r1(cy + Math.sin(a) * ry * d), rot: Math.round(rnd() * 180) };
    });

  if (art.vessel === "glass") {
    return (
      <svg viewBox="0 0 96 96" className={className} aria-hidden>
        <path d="M28 20h40l-5 60a6 6 0 0 1-6 5H39a6 6 0 0 1-6-5z" fill="#fff" stroke="#cfd8d3" strokeWidth="2.5" />
        <path d="M31 34h34l-3.800 45a4 4 0 0 1-4 3.500H38.800a4 4 0 0 1-4-3.500z" fill={base} />
        <path d="M32.500 52c6-5 11 4 17 0s9-3 14 0l-1 12c-7 4-11-3-16 0s-9 3-13 0z" fill={main} opacity=".85" />
        {scatter(6, 48, 35, 15, 5).map((p, k) => (
          <circle key={k} cx={p.x} cy={p.y} r={3.4} fill={k % 2 ? garnish : main} />
        ))}
      </svg>
    );
  }
  const tray = art.vessel === "tray";
  const pan = art.vessel === "pan";
  const deep = art.vessel === "bowl";
  const inner = deep ? 29 : 27;
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden>
      {pan && <rect x="74" y="43" width="22" height="9" rx="4.500" fill="#4b4f52" />}
      {tray ? (
        <>
          <rect x="7" y="18" width="82" height="60" rx="11" fill="#8b9490" />
          <rect x="12" y="23" width="72" height="50" rx="7" fill={base} />
        </>
      ) : (
        <>
          <circle cx="48" cy="48" r="38" fill={pan ? "#4b4f52" : "#fff"} stroke={pan ? "#3a3d40" : "#cfd8d3"} strokeWidth="2.500" />
          <circle cx="48" cy="48" r={inner + 3} fill={pan ? "#34373a" : deep ? "#e3e9e5" : "#f3f6f4"} />
          <circle cx="48" cy="48" r={inner} fill={base} />
        </>
      )}
      {scatter(tray ? 8 : 7, 48, 48, tray ? 32 : inner - 4, tray ? 20 : inner - 4).map((p, k) => (
        <ellipse key={k} cx={p.x} cy={p.y} rx={7} ry={5} fill={main} transform={`rotate(${p.rot} ${p.x} ${p.y})`} />
      ))}
      {scatter(9, 48, 48, tray ? 33 : inner - 3, tray ? 21 : inner - 3).map((p, k) => (
        <ellipse key={k} cx={p.x} cy={p.y} rx={3.6} ry={2} fill={garnish} transform={`rotate(${p.rot} ${p.x} ${p.y})`} />
      ))}
    </svg>
  );
}
