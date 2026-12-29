#!/usr/bin/env bash
# ============================================================
# deploy/kaloriai-push-kur.sh — KaloriAI arka plan bildirimleri (Web Push)
# ------------------------------------------------------------
# İSTEĞE BAĞLI. Uygulama artık .env'de anahtar yoksa VAPID çiftini kendisi
# üretip veritabanında saklar; bildirimler için bu script gerekmez. Anahtarları
# .env'de tutmak ya da dakikalık cron yedeği kurmak isteyenler içindir.
# DİKKAT: yeni anahtar üretmek, önceden açılmış cihaz aboneliklerini geçersiz
# kılar; o cihazlarda bildirimlerin yeniden açılması gerekir.
#
# Bu script:
#   1) VAPID anahtar çiftini üretir (yoksa) ve .env'e işler (idempotent blok)
#   2) CRON_SECRET üretir (harici tetikleme için)
#   3) kaloriai'yi yeniden başlatır (Next .env'i açılışta okur)
#   4) /api/push/cron ile anahtarların sunucuya ulaştığını doğrular
#   5) uygulama içi zamanlayıcı kapalıysa dakikalık cron yedeği kurar
#
# Kullanım:
#   sudo bash deploy/kaloriai-push-kur.sh            # kur/onar
#   sudo bash deploy/kaloriai-push-kur.sh --kontrol  # sadece durum
# ============================================================
set -uo pipefail

APP=/opt/gnc/kaloriai
ENVF=$APP/.env
PORT=3003
MODE="${1:-}"
BEGIN_MARK="# >>> gnc-push (otomatik — elle düzenlemeyin)"
END_MARK="# <<< gnc-push"

info() { printf '\033[36m[+] %s\033[0m\n' "$*"; }
ok()   { printf '\033[32m[+] %s\033[0m\n' "$*"; }
warn() { printf '\033[33m[!] %s\033[0m\n' "$*"; }
err()  { printf '\033[31m[x] %s\033[0m\n' "$*" >&2; }

env_get() { # $1=anahtar
  [[ -f "$ENVF" ]] || return 0
  grep -E "^$1=" "$ENVF" | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//"
}

durum() {
  local pub
  pub=$(env_get VAPID_PUBLIC_KEY)
  if [[ -n "$pub" ]]; then ok "VAPID açık anahtarı: ${pub:0:24}…"
  else info "VAPID anahtarı .env içinde yok; uygulama veritabanındaki kendi anahtarını kullanır"; fi
  [[ -n "$(env_get VAPID_PRIVATE_KEY)" ]] && ok "VAPID özel anahtarı tanımlı" || warn "VAPID özel anahtarı YOK"
  local json
  json=$(curl -s -m 10 -H "x-cron-secret: $(env_get CRON_SECRET)" "http://127.0.0.1:$PORT/api/push/cron" 2>/dev/null || true)
  if [[ -z "$json" ]]; then
    err "sunucu yanıt vermedi (:$PORT) — pm2 logs kaloriai --lines 30"
    return 1
  fi
  printf '%s' "$json" | node -e '
    let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{
      try{
        const j=JSON.parse(s);
        console.log("    zamanlayıcı : " + (j.running ? "ÇALIŞIYOR" : "KAPALI"));
        console.log("    VAPID       : " + (j.pushConfigured===undefined ? "BİLİNMİYOR (kod eski — rebuild gerek)" : j.pushConfigured ? "tanımlı" : "YOK"));
        console.log("    saat dilimi : " + (j.tz||"?"));
        if(j.lastScan) console.log("    son tarama  : " + JSON.stringify(j.lastScan));
      }catch{ console.log("    ham yanıt   : " + s.slice(0,200)); }
    });'
}

if [[ "$MODE" == "--kontrol" ]]; then durum; exit $?; fi

[[ $EUID -eq 0 ]] || { err "root gerekli: sudo bash $0"; exit 1; }
[[ -d "$APP" ]] || { err "$APP yok"; exit 1; }
if [[ ! -d "$APP/node_modules/web-push" ]]; then
  err "$APP/node_modules/web-push yok — önce: cd $APP && bun install"
  exit 1
fi

# ---------- 1) anahtarlar ----------
PUB=$(env_get VAPID_PUBLIC_KEY)
PRIV=$(env_get VAPID_PRIVATE_KEY)
SECRET=$(env_get CRON_SECRET)

if [[ -z "$PUB" || -z "$PRIV" ]]; then
  info "VAPID anahtar çifti üretiliyor"
  keys=$( cd "$APP" && node -e 'const w=require("web-push");const k=w.generateVAPIDKeys();process.stdout.write(k.publicKey+" "+k.privateKey)' ) || {
    err "anahtar üretilemedi (web-push çalıştırılamadı)"; exit 1; }
  read -r PUB PRIV <<<"$keys"
  [[ -n "$PUB" && -n "$PRIV" ]] || { err "anahtar üretilemedi"; exit 1; }
else
  ok "VAPID anahtarları mevcut (korunuyor)"
fi
[[ -n "$SECRET" ]] || SECRET=$(openssl rand -hex 16)
CONTACT=$(env_get VAPID_CONTACT)
[[ -n "$CONTACT" ]] || CONTACT="mailto:admin@gncinc.online"

# ---------- 2) .env'e yaz (idempotent blok) ----------
touch "$ENVF"
TMP=$(mktemp)
awk -v b="$BEGIN_MARK" -v e="$END_MARK" '
  $0==b {skip=1; next}
  $0==e {skip=0; next}
  !skip {print}
' "$ENVF" >"$TMP"
{
  printf '%s\n' "$BEGIN_MARK"
  printf 'VAPID_PUBLIC_KEY=%s\n' "$PUB"
  printf 'VAPID_PRIVATE_KEY=%s\n' "$PRIV"
  printf 'VAPID_CONTACT="%s"\n' "$CONTACT"
  printf 'CRON_SECRET=%s\n' "$SECRET"
  printf '%s\n' "$END_MARK"
} >>"$TMP"
chmod 600 "$TMP"
mv "$TMP" "$ENVF"
chown --reference="$APP" "$ENVF" 2>/dev/null || true
ok ".env güncellendi: $ENVF (600, yalnız VAPID/CRON bloğu yenilendi)"

# ---------- 3) yeniden başlat ----------
info "kaloriai yeniden başlatılıyor (yeni .env okunacak)"
set -a; . <(grep -E '^(VAPID_|CRON_)' "$ENVF"); set +a
pm2 restart kaloriai --update-env >/dev/null 2>&1 \
  || { err "kaloriai yeniden başlatılamadı — sudo pm2 ls"; exit 1; }
pm2 save >/dev/null 2>&1 || true

for _ in $(seq 1 25); do
  code=$(curl -s -o /dev/null -w '%{http_code}' -m 3 "http://127.0.0.1:$PORT/" || echo 000)
  [[ "$code" =~ ^[23] ]] && break
  sleep 2
done
[[ "$code" =~ ^[23] ]] || { err "kaloriai :$PORT yanıt vermiyor (HTTP $code) — sudo pm2 logs kaloriai --lines 40"; exit 1; }
ok "kaloriai ayakta (:$PORT)"

# ---------- 4) doğrula ----------
sleep 2
json=$(curl -s -m 10 -H "x-cron-secret: $SECRET" "http://127.0.0.1:$PORT/api/push/cron" 2>/dev/null || true)
read -r RUNNING CONFIGURED < <(printf '%s' "$json" | node -e '
  let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{
    try{const j=JSON.parse(s);
      console.log((j.running?"1":"0")+" "+(j.pushConfigured===undefined?"?":(j.pushConfigured?"1":"0")));
    }catch{console.log("0 ?")}});')

case "${CONFIGURED:-?}" in
  1) ok "VAPID sunucuya ulaştı (pushConfigured=true)" ;;
  0) err "VAPID hâlâ görünmüyor — rebuild gerekmiş olabilir (push.configured kodu)"; ;;
  *) warn "kod eski: /api/push/cron 'pushConfigured' döndürmüyor — rebuild sonrası tekrar çalıştır" ;;
esac

# ---------- 5) zamanlayıcı yedeği ----------
if [[ "${RUNNING:-0}" == "1" ]]; then
  ok "uygulama içi zamanlayıcı çalışıyor (dakikada bir tarama)"
  crontab -l 2>/dev/null | grep -v 'gnc-kaloriai-push' | crontab - 2>/dev/null || true
else
  warn "uygulama içi zamanlayıcı KAPALI — dakikalık dış cron kuruluyor"
  ( crontab -l 2>/dev/null | grep -v 'gnc-kaloriai-push'
    echo "* * * * * curl -s -m 30 -X POST -H \"x-cron-secret: $SECRET\" http://127.0.0.1:$PORT/api/push/cron >/dev/null 2>&1 # gnc-kaloriai-push"
  ) | crontab -
  ok "cron kuruldu (her dakika POST /api/push/cron)"
fi

echo
durum || true
echo
info "test: KaloriAI → Profil → Bildirimler → 'Etkinleştir' → 'Test bildirimi gönder'"
info "hatırlatıcı saati gelince uygulama KAPALI olsa da bildirim gelir"
