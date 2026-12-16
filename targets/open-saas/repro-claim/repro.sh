#!/usr/bin/env bash
# Sends evt_inv_1 (invoice.paid for the Credits 10 plan, customer cus_team1) once,
# signed with STRIPE_WEBHOOK_SECRET (default whsec_stutter_local).
# usage: BASE_URL=http://localhost:3001 ./repro.sh
set -euo pipefail
cd "$(dirname "$0")"
: "${BASE_URL:?set BASE_URL to the running server}"
SECRET="${STRIPE_WEBHOOK_SECRET:-whsec_stutter_local}"
t=$(date +%s)
sig=$(printf '%s.%s' "$t" "$(cat invoice-paid.json)" | openssl dgst -sha256 -hmac "$SECRET" | awk '{print $NF}')
curl -sS -o /dev/null -w "evt_inv_1 -> HTTP %{http_code}\n" -X POST "$BASE_URL/payments-webhook" \
  -H 'Content-Type: application/json' -H "Stripe-Signature: t=$t,v1=$sig" --data-binary @invoice-paid.json
