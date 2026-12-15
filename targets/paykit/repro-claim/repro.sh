#!/usr/bin/env bash
# Sends evt_0001 (customer.subscription.updated, sub_one_a -> active) once, signed
# with STRIPE_WEBHOOK_SECRET (default whsec_stutter_local), to a running PayKit app.
# usage: BASE_URL=http://127.0.0.1:3000 ./repro.sh
set -euo pipefail
cd "$(dirname "$0")"
: "${BASE_URL:?set BASE_URL to the running app}"
SECRET="${STRIPE_WEBHOOK_SECRET:-whsec_stutter_local}"
t=$(date +%s)
sig=$(printf '%s.%s' "$t" "$(cat 1.json)" | openssl dgst -sha256 -hmac "$SECRET" | awk '{print $NF}')
curl -sS -o /dev/null -w "evt_0001 -> HTTP %{http_code}\n" -X POST "$BASE_URL/paykit/webhook" \
  -H 'Content-Type: application/json' -H "Stripe-Signature: t=$t,v1=$sig" --data-binary @1.json
