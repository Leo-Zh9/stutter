// Sends signed invoice.paid events for credit-pack purchases, the one open-saas
// event that adds to a balance instead of setting a state. Same signing as
// targets/stripe/lifecycles.mjs: the target's own pinned Stripe SDK.
// usage: node invoices.mjs --sdk <node_modules/stripe> --url <endpoint> --secret <whsec>
import { createRequire } from "node:module";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith("--")) acc.push([a.slice(2), all[i + 1]]);
  return acc;
}, []));
const Stripe = createRequire(import.meta.url)(args.sdk);
const stripe = new Stripe("sk_test_offline_never_used");
const T0 = Date.UTC(2026, 9, 2) / 1000;

const purchases = [
  ["cus_team1", "in_credits_1"],
  ["cus_team3", "in_credits_3"],
  ["cus_team5", "in_credits_5"],
];

let n = 0;
for (const [customer, invoice] of purchases) {
  const t = T0 + 600 * n++;
  const event = {
    id: `evt_inv_${n}`, object: "event", api_version: "2025-04-30.basil", created: t, livemode: false,
    pending_webhooks: 1, request: { id: null, idempotency_key: null }, type: "invoice.paid",
    data: { object: {
      id: invoice, object: "invoice", customer, status: "paid", amount_paid: 900, currency: "usd",
      status_transitions: { paid_at: t, finalized_at: t },
      lines: { object: "list", has_more: false, data: [{
        id: `il_${invoice}`, object: "line_item", amount: 900, quantity: 1,
        pricing: { type: "price_details", price_details: { price: "price_credits_10", product: "prod_credits" } },
      }] },
    } },
  };
  const payload = JSON.stringify(event);
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret: args.secret });
  const res = await fetch(args.url, { method: "POST", headers: { "content-type": "application/json", "stripe-signature": header }, body: payload });
  if (!res.ok) throw new Error(`${event.id}: HTTP ${res.status}`);
}
console.log(`delivered ${purchases.length} invoice.paid events`);
