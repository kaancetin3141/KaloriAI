#!/usr/bin/env bash
# KaloriAI yapay zekâ anahtarı (Z.ai). Anahtarı ekrana yazmadan sorar, iki modeli
# gerçekten dener, çalışıyorsa .env'e ekleyip kaloriai'yi yeniden başlatır.
# Deneme başarısızsa hiçbir şey değişmez.
#   sudo bash deploy/kaloriai-ai-kur.sh
set -uo pipefail

APP=${APP:-/opt/gnc/kaloriai}
ENVF=$APP/.env
PORT=3003
API=${ZAI_BASE_URL:-https://api.z.ai/api/paas/v4}

ok()  { printf '\033[32m[+] %s\033[0m\n' "$*"; }
err() { printf '\033[31m[x] %s\033[0m\n' "$*" >&2; }

[[ -f "$ENVF" ]] || { err "$ENVF bulunamadı"; exit 1; }
[[ -w "$ENVF" ]] || { err "yazma izni yok, sudo ile çalıştırın"; exit 1; }
env_get() { grep -E "^$1=" "$ENVF" | tail -1 | cut -d= -f2- | tr -d "\"'"; }
TEXT=$(env_get ZAI_TEXT_MODEL); TEXT=${TEXT:-glm-4.7-flash}
VISION=$(env_get ZAI_VISION_MODEL); VISION=${VISION:-glm-4.6v-flash}

read -rsp "Z.ai API anahtarını yapıştırıp Enter'a basın (ekranda görünmez): " KEY; echo
KEY=$(printf '%s' "$KEY" | tr -d '[:space:]')
[[ "$KEY" =~ ^[A-Za-z0-9._-]{16,}$ ]] || { err "bu bir anahtara benzemiyor"; exit 1; }

dene() { # $1=ad  $2=istek gövdesi
  local out code
  # Anahtar komut satırında görünmesin diye curl ayarı stdin'den verilir
  out=$(printf 'header = "Authorization: Bearer %s"\n' "$KEY" | curl -sS -m 90 -K - -w '\n%{http_code}' \
    -H 'Content-Type: application/json' --data-binary @<(printf '%s' "$2") "$API/chat/completions")
  code=${out##*$'\n'}
  if [[ "$code" == 200 ]]; then ok "$1 çalışıyor"; return 0; fi
  err "$1 çalışmadı (HTTP $code): ${out%$'\n'*}"
  return 1
}
dene "Metin modeli ($TEXT)" "{\"model\":\"$TEXT\",\"max_tokens\":20,\"thinking\":{\"type\":\"disabled\"},\"messages\":[{\"role\":\"user\",\"content\":\"Merhaba de\"}]}" || exit 1
IMG=$(base64 -w0 "$APP/public/icon-192.png")
dene "Görsel modeli ($VISION)" "{\"model\":\"$VISION\",\"max_tokens\":20,\"thinking\":{\"type\":\"disabled\"},\"messages\":[{\"role\":\"user\",\"content\":[{\"type\":\"image_url\",\"image_url\":{\"url\":\"data:image/png;base64,$IMG\"}},{\"type\":\"text\",\"text\":\"Bu ne?\"}]}]}" || exit 1

TMP=$(mktemp "$ENVF.XXXXXX")
# Dosyanın sonunda satır sonu yoksa anahtar önceki satıra yapışmasın
{ grep -v '^ZAI_API_KEY=' "$ENVF"; printf 'ZAI_API_KEY=%s\n' "$KEY"; } >"$TMP"
chown --reference="$ENVF" "$TMP"; chmod 600 "$TMP"; mv "$TMP" "$ENVF"
ok "anahtar $ENVF dosyasına eklendi"

export ZAI_API_KEY=$KEY
pm2 restart kaloriai --update-env >/dev/null 2>&1 || { err "yeniden başlatılamadı: sudo pm2 ls"; exit 1; }
pm2 save >/dev/null 2>&1 || true
for _ in $(seq 1 25); do
  sleep 2
  if curl -s -m 3 "http://127.0.0.1:$PORT/api/health" | grep -q '"ai":{"key":true}'; then ok "KaloriAI yapay zekâ anahtarını gördü, hazır"; exit 0; fi
done
err "KaloriAI anahtarı görmedi: sudo pm2 logs kaloriai --lines 40"; exit 1
