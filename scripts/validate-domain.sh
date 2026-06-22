#!/usr/bin/env bash
# Validação do DoD de AND-27 (domínio + SSL + CDN + security headers).
# Uso: ./scripts/validate-domain.sh agents.starkmkt.com
#
# Roda os checks do Passo 8 do docs/DOMAIN-SETUP.md e imprime PASS/FAIL por item.
# Retorna exit code != 0 se algum check crítico falhar.

set -u

DOMAIN="${1:-${DOMAIN:-}}"
if [[ -z "${DOMAIN}" ]]; then
  echo "usage: $0 <domain>   (ou DOMAIN=agents.starkmkt.com $0)" >&2
  exit 2
fi

ASSET_PATH="${ASSET_PATH:-/styles.css}"
REQUIRED_HEADERS=(
  "strict-transport-security"
  "x-content-type-options"
  "referrer-policy"
  "permissions-policy"
  "x-frame-options"
)

fails=0
pass() { printf "  \033[32mPASS\033[0m  %s\n" "$1"; }
fail() { printf "  \033[31mFAIL\033[0m  %s\n" "$1"; fails=$((fails+1)); }
info() { printf "  \033[34mINFO\033[0m  %s\n" "$1"; }

section() { printf "\n== %s ==\n" "$1"; }

section "1) Certificado HTTPS válido"
https_headers="$(curl -IsS --max-time 10 "https://${DOMAIN}/" 2>&1)" || true
status_line="$(echo "${https_headers}" | head -n1 | tr -d '\r')"
if echo "${status_line}" | grep -Eq '^HTTP/.* (200|301|302|304|308)'; then
  pass "GET https://${DOMAIN}/ → ${status_line}"
else
  fail "GET https://${DOMAIN}/ resposta inesperada: ${status_line:-sem resposta}"
fi

section "2) Redirect http → https"
http_headers="$(curl -IsS --max-time 10 "http://${DOMAIN}/" 2>&1)" || true
http_status="$(echo "${http_headers}" | head -n1 | tr -d '\r')"
http_location="$(echo "${http_headers}" | awk 'BEGIN{IGNORECASE=1}/^location:/{print $2}' | tr -d '\r')"
if echo "${http_status}" | grep -Eq '^HTTP/.* (301|308)' && [[ "${http_location}" =~ ^https:// ]]; then
  pass "http → https (${http_status}, Location: ${http_location})"
else
  fail "redirect ausente ou não canônico — status='${http_status}' location='${http_location:-<vazio>}'"
fi

section "3) Security headers presentes"
headers_lower="$(echo "${https_headers}" | tr '[:upper:]' '[:lower:]')"
for h in "${REQUIRED_HEADERS[@]}"; do
  value="$(echo "${headers_lower}" | awk -v hh="^${h}:" '$0 ~ hh {sub(/^[^:]+: */,""); print; exit}' | tr -d '\r')"
  if [[ -n "${value}" ]]; then
    pass "${h}: ${value}"
  else
    fail "${h}: ausente"
  fi
done

section "4) CDN (cf-cache-status em asset estático)"
asset_headers="$(curl -IsS --max-time 10 "https://${DOMAIN}${ASSET_PATH}" 2>&1)" || true
cf_status="$(echo "${asset_headers}" | awk 'BEGIN{IGNORECASE=1}/^cf-cache-status:/{sub(/^[^:]+: */,""); print; exit}' | tr -d '\r')"
cf_ray="$(echo "${asset_headers}" | awk 'BEGIN{IGNORECASE=1}/^cf-ray:/{sub(/^[^:]+: */,""); print; exit}' | tr -d '\r')"
if [[ -n "${cf_status}" ]]; then
  case "${cf_status^^}" in
    HIT|MISS|EXPIRED|REVALIDATED|UPDATING|STALE|DYNAMIC)
      pass "cf-cache-status: ${cf_status} (cf-ray: ${cf_ray:-n/a}) — pedir novamente se for DYNAMIC/MISS na 1ª chamada"
      ;;
    *)
      fail "cf-cache-status inesperado: ${cf_status}"
      ;;
  esac
else
  fail "cf-cache-status ausente em ${ASSET_PATH} — Cloudflare não está proxy-ando esta rota"
fi

section "5) Scan externo (manual)"
info "SSL Labs (meta ≥ A):        https://www.ssllabs.com/ssltest/analyze.html?d=${DOMAIN}"
info "Security Headers (meta ≥ A): https://securityheaders.com/?q=${DOMAIN}&followRedirects=on"

section "Resumo"
if (( fails == 0 )); then
  printf "  \033[32mOK\033[0m — todos os checks automatizados passaram para %s\n" "${DOMAIN}"
  exit 0
else
  printf "  \033[31mFALHOU\033[0m — %d check(s) precisam de atenção\n" "${fails}"
  exit 1
fi
