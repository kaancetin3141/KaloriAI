/**
 * Sessiz saatler (22:00–08:00): bu aralıkta hiçbir hatırlatıcı bildirimi çıkmaz.
 * Sunucu zamanlayıcısı, cihaz içi bildirimler ve Profil ekranı aynı kuralı buradan
 * okur. İstemcide de güvenle içe aktarılabilir.
 */
const QUIET_START_MIN = 22 * 60;
const QUIET_END_MIN = 8 * 60;

/** "HH:mm" → gece yarısından beri geçen dakika */
export function minuteOfTime(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function isQuietMinute(minuteOfDay: number): boolean {
  return minuteOfDay >= QUIET_START_MIN || minuteOfDay < QUIET_END_MIN;
}
