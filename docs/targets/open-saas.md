# wasp-lang/open-saas

| | |
|---|---|
| Repo | [wasp-lang/open-saas](https://github.com/wasp-lang/open-saas), 16.6k stars, read 2026-12-16 |
| Run | the `wasp-v0.26-template` tag (`5bcfcd9`, 2026-10-26), which `wasp new -t saas` gives users of the released Wasp 0.26.2 |
| Read | `main` at `a7a9966` (2026-12-15), which needs Wasp 0.27 (not released yet) |
| Code changed | one line of config: the email provider is set to SMTP so `wasp build` accepts it ([setup.md](../../targets/open-saas/setup.md)) |
| Config | [targets/open-saas](../../targets/open-saas) |

## The finding: paid credits are lost if the server dies between two commits

`processWebhookEventOnce` saves the event id first and grants the credits second, as two separate statements ([processedWebhookEvent.ts#L21-L45](https://github.com/wasp-lang/open-saas/blob/a7a9966b84/template/app/src/payment/processedWebhookEvent.ts#L21-L45)). If the process dies after the first commit and before the second (a deploy, an OOM kill, a platform restart), the row stays. Every redelivery of that event then hits the unique key, is logged as "Skipping already processed webhook event", and gets a 2xx. The processor stops retrying, and the user never gets the credits they paid for. Nothing ever removes or reclaims the row: the cleanup in the `catch` only runs when the handler throws, not when the process is gone.

On `main` the same helper guards the credit grant for all four processors: Stripe `invoice.paid`, Polar `order.paid`, Lemon Squeezy `order_created` and Paddle. In the released 0.26 template every Stripe event goes through it, so subscription changes can be lost the same way.

**How it was found and checked.**

- `stutter check -fault 'crash(#16@commit1)'` on the 0.26 template kills the server right after the first commit of `invoice.paid` (`evt_inv_1`, Credits 10 for `cus_team1`), restarts it, and lets the delivery be retried. In 3 of 3 runs the user ends with 3 credits instead of 13.
- The standalone repro ([targets/open-saas/repro-claim](../../targets/open-saas/repro-claim)) puts in the row a crash leaves, then delivers the event once. Run on 2026-12-16: with the row, HTTP 204, credits stay 3, `datePaid` stays null. Without it (control), credits 13 and `datePaid` set.
- `main` was read, not run. `processedWebhookEvent.ts` is byte-identical to the 0.26 template's (same blob, `8fb4f50`), and `main`'s Stripe handler calls it around `recordUserPayment` ([stripe/webhook.ts](https://github.com/wasp-lang/open-saas/blob/a7a9966b84/template/app/src/payment/stripe/webhook.ts), [user.ts](https://github.com/wasp-lang/open-saas/blob/a7a9966b84/template/app/src/payment/user.ts)).

**Upstream.** Not reported (checked 2026-12-16). #688 and #735 asked for duplicate protection, and #732 added this helper. #732's description accepts a different gap: a concurrent duplicate answered 2xx while the first attempt later fails. #737 lists the remaining webhook robustness points (permanent errors retried, slow handlers, ordering), not this one. A comment on #735 suggested claiming in the same transaction as the credit write, but that wasn't adopted and the crash case wasn't raised.

## Issue draft (not filed)

No issue template. The draft follows recent bug reports such as #755: a bold "What happens", line links at a commit, and a short fix.

**Title:** Paid credits are never granted if the server dies right after the webhook event is recorded

**Body:**

> **What happens**
>
> `processWebhookEventOnce` commits the `ProcessedWebhookEvent` row and then runs the handler as a separate statement ([processedWebhookEvent.ts#L21-L45](https://github.com/wasp-lang/open-saas/blob/a7a9966b84/template/app/src/payment/processedWebhookEvent.ts#L21-L45)). If the server process dies between the two commits (a deploy, an OOM kill, a platform restart), the row stays but `recordUserPayment` never ran. Every redelivery then hits the unique key, logs "Skipping already processed webhook event" and returns a 2xx, so the processor stops retrying. The user has paid and never gets the credits. The `catch` that removes the row only runs when the handler throws, so nothing ever clears it.
>
> On `main` this covers the credit grant for all four processors: Stripe `invoice.paid`, Polar `order.paid`, Lemon Squeezy `order_created` and Paddle. In the 0.26 template that `wasp new -t saas` generates today, every Stripe event goes through it, so a subscription change can be lost the same way.
>
> This is a different case from the one #732 accepts (a concurrent duplicate answered 2xx while the first attempt fails later): here there is only one delivery at a time, and the first attempt never finishes.
>
> **Reproduce** (no need to kill anything: put the row in the state the crash leaves)
>
> On an app from `wasp new -t saas` (Wasp 0.26.2), with `STRIPE_WEBHOOK_SECRET=whsec_stutter_local` and `PAYMENTS_CREDITS_10_PLAN_ID=price_credits_10` in `.env.server`, and a user whose `paymentProcessorUserId` is `cus_team1`:
>
> ```bash
> git clone --depth 1 https://github.com/Leo-Zh9/stutter
> cd stutter/targets/open-saas/repro-claim
> psql "$DATABASE_URL" -f stuck-claim.sql      # the row a crash leaves for evt_inv_1
> BASE_URL=http://localhost:3001 ./repro.sh    # evt_inv_1 (invoice.paid, Credits 10) -> HTTP 204
> psql "$DATABASE_URL" -c "SELECT credits, \"datePaid\" FROM \"User\" WHERE \"paymentProcessorUserId\" = 'cus_team1'"
> ```
>
> With the row, the delivery gets 204 and credits stay unchanged with `datePaid` null. Without it, the same delivery adds 10 credits and sets `datePaid`.
>
> Found while bug hunting with [Stutter](https://github.com/Leo-Zh9/stutter), a webhook replay tool I built. It kills the server right after that first commit and lets Stripe redeliver; the credits were lost in 3 of 3 runs.
>
> **Possible fix**
>
> Record the event id and grant the credits in one transaction, so a crash rolls back both and the redelivery runs again:
>
> ```ts
> await prisma.$transaction(async (tx) => {
>   await tx.processedWebhookEvent.create({ data: webhookEvent });
>   await tx.user.update({ /* recordUserPayment */ });
> });
> ```
>
> A duplicate then fails on the unique key inside its own transaction and can be skipped as today.
