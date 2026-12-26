type PremiumFields = {
  tier: string;
  trialEndsAt: Date | null;
  renewsAt: Date | null;
  cancelledAt: Date | null;
};

/** Ücretli dönemin veya denemenin bittiği an (hangisi daha geçse); tarih yoksa null. */
export function premiumUntil(sub: Pick<PremiumFields, "trialEndsAt" | "renewsAt">): Date | null {
  const ends = [sub.renewsAt, sub.trialEndsAt].filter((d): d is Date => d != null);
  return ends.length ? new Date(Math.max(...ends.map((d) => d.getTime()))) : null;
}

/**
 * Tek kaynak: premium hâlâ geçerli mi?
 * Dönem ya da deneme bitene kadar geçerlidir; iptal yalnız yenilemeyi durdurur.
 * Hiç tarihi olmayan eski premium kayıtlar iptal edilene kadar geçerlidir.
 */
export function isPremium(sub: PremiumFields | null, now: Date = new Date()): boolean {
  if (!sub || sub.tier !== "premium") return false;
  const until = premiumUntil(sub);
  return until ? until > now : !sub.cancelledAt;
}
