# wasp-lang/open-saas

| | |
|---|---|
| Repo | [wasp-lang/open-saas](https://github.com/wasp-lang/open-saas), 16.6k stars, read 2026-12-16 |
| Run | the `wasp-v0.26-template` tag (`5bcfcd9`, 2026-10-26), which `wasp new -t saas` gives users of the released Wasp 0.26.2 |
| Read | `main` at `a7a9966` (2026-12-15), which needs Wasp 0.27 (not released yet) |
| Code changed | one line of config: the email provider is set to SMTP so `wasp build` accepts it ([setup.md](../../targets/open-saas/setup.md)) |
| Config | [targets/open-saas](../../targets/open-saas) |

## Hunt results (released 0.26 template, 2026-12-16)

[hunt/REPORT.md](../../targets/open-saas/hunt/REPORT.md). The trace has 19 events: the 16-event Stripe lifecycle workload plus 3 credit purchases. Every single fault was run, 108 schedules in 696 s.

| Fault | Run | Failed |
|---|---|---|
| lost | 19 | 0 |
| concurrent | 19 | 0 |
| reorder | 32 | 10 (1 more is a no-op pair) |
| crash after commit | 38 | 14 |

Duplicates and concurrent duplicates are handled: the `ProcessedWebhookEvent` unique key catches them. Every failure falls in one of the groups below.

| What breaks | Findings | User impact | Upstream |
|---|---|---|---|
| Crash after the claim on `invoice.paid` | crash on #16, #17, #18 | paid credits never granted | filed as [#796](https://github.com/wasp-lang/open-saas/issues/796) |
| Crash after the claim on a subscription event | crash on #4, #9, #11, #13, #15 | a cancellation is lost (the user keeps access) or an activation is lost | 0.26 template only, already described in #796. On `main`, subscription events aren't claimed and are synced from Stripe |
| Crash after the claim on an event the app ignores (`customer.subscription.created`) | crash on #0, #8, #10, #12, #14 | a leftover row, nothing users see | not reported |
| Reorder of subscription events | 10 findings, e.g. `deleted` then a late `updated(active)` | a canceled user shows `active`, or a paying user `deleted` | fixed on `main` by [#776](https://github.com/wasp-lang/open-saas/pull/776) (sync state from the processor); not yet in a released template |

Finding 3 (crash on #5) failed with an empty diff, so no state change is attributed to it.

## The finding: paid credits are lost if the server dies between two commits

`processWebhookEventOnce` saves the event id first and grants the credits second, as two separate statements ([processedWebhookEvent.ts#L21-L45](https://github.com/wasp-lang/open-saas/blob/a7a9966b84/template/app/src/payment/processedWebhookEvent.ts#L21-L45)). If the process dies after the first commit and before the second (a deploy, an OOM kill, a platform restart), the row stays. Every redelivery of that event then hits the unique key, is logged as "Skipping already processed webhook event", and gets a 2xx. The processor stops retrying, and the user never gets the credits they paid for. Nothing ever removes or reclaims the row: the cleanup in the `catch` only runs when the handler throws, not when the process is gone.

On `main` the same helper guards the credit grant for all four processors: Stripe `invoice.paid`, Polar `order.paid`, Lemon Squeezy `order_created` and Paddle. In the released 0.26 template every Stripe event goes through it, so subscription changes can be lost the same way.

**How it was found and checked.**

- `stutter check -fault 'crash(#16@commit1)'` on the 0.26 template kills the server right after the first commit of `invoice.paid` (`evt_inv_1`, Credits 10 for `cus_team1`), restarts it, and lets the delivery be retried. In 3 of 3 runs the user ends with 3 credits instead of 13.
- The standalone repro ([targets/open-saas/repro-claim](../../targets/open-saas/repro-claim)) puts in the row a crash leaves, then delivers the event once. Run on 2026-12-16: with the row, HTTP 204, credits stay 3, `datePaid` stays null. Without it (control), credits 13 and `datePaid` set.
- `main` was read, not run. `processedWebhookEvent.ts` is byte-identical to the 0.26 template's (same blob, `8fb4f50`), and `main`'s Stripe handler calls it around `recordUserPayment` ([stripe/webhook.ts](https://github.com/wasp-lang/open-saas/blob/a7a9966b84/template/app/src/payment/stripe/webhook.ts), [user.ts](https://github.com/wasp-lang/open-saas/blob/a7a9966b84/template/app/src/payment/user.ts)).

**Live repro (2026-12-16).** Against a production build of the 0.26 template, with `scripts/recheck-repro.py open-saas repro-claim … --state repro-claim/stuck-claim.sql`. Raw output: [issue-796-run.txt](../evidence/open-saas/issue-796-run.txt). The page in the screenshot is rendered from that output. Seeing the credits in the app's own UI needs a signed-in test account, which I haven't created.

![open-saas #796 live repro](../evidence/open-saas/issue-796.jpg)

**Reachability (checked 2026-12-16).**

- **Request path:** `POST /payments-webhook` (Wasp `api`, `express.raw` middleware) → Stripe signature check (`constructEvent`) → `handleStripeEvent`. No auth or rate limit applies to the route, and Stripe is the default processor (`src/payment/paymentProcessor.ts`). The Credits 10 plan ships in the template.
- **Precondition:** a signed, genuine Stripe delivery, then the process stopping, or the database dropping, between the claim and the grant.
- **Shutdown:** the generated `server.ts` registers no SIGTERM handler ([Wasp's template](https://github.com/wasp-lang/wasp/blob/c99579aa63/waspc/data/Generator/templates/server/src/server.ts)), and Wasp's request for a teardown hook is still open ([wasp-lang/wasp#592](https://github.com/wasp-lang/wasp/issues/592)). So a deploy on Fly, Railway or Render, which signal SIGTERM, ends in-flight requests at once.
- **Database drop:** by reading the `catch` ([processedWebhookEvent.ts#L38-L44](https://github.com/wasp-lang/open-saas/blob/a7a9966b84/template/app/src/payment/processedWebhookEvent.ts#L38-L44)), not run: if the database is unreachable when the grant runs, the `delete` there fails too, and the row stays.
- **Duplicates:** #391 (2025) added transactions to the payment operations, not to webhooks.
- **User reports:** none found. The repo has no Discussions, and issue searches for missing credits turned up nothing.
- **Window:** one database round trip on `main`'s Stripe and Polar paths. So per payment it's rare, but when it happens the loss is permanent and silent.

**Upstream.** Not reported (checked 2026-12-16). #688 and #735 asked for duplicate protection, and #732 added this helper. #732's description accepts a different gap: a concurrent duplicate answered 2xx while the first attempt later fails. #737 lists the remaining webhook robustness points (permanent errors retried, slow handlers, ordering), not this one. A comment on #735 suggested claiming in the same transaction as the credit write, but that wasn't adopted and the crash case wasn't raised.

## Issue (filed 2026-12-16 as [#796](https://github.com/wasp-lang/open-saas/issues/796))

No issue template. The draft follows recent bug reports such as #755: a bold "What happens", line links at a commit, and a short fix.

**Title:** Paid credits are never granted if the server dies right after the webhook event is recorded

**Body:**

> **What happens**
>
> `processWebhookEventOnce` commits the `ProcessedWebhookEvent` row, then runs the handler as a separate statement ([processedWebhookEvent.ts#L21-L45](https://github.com/wasp-lang/open-saas/blob/a7a9966b84/template/app/src/payment/processedWebhookEvent.ts#L21-L45)). If the server dies between the two (deploy, OOM kill, restart), the row stays but `recordUserPayment` never ran. Every redelivery hits the unique key, is skipped as already processed, and gets a 2xx, so the processor stops retrying. The `catch` that removes the row only runs when the handler throws, so nothing clears it.
>
> **When it happens.** The process has to stop between those two statements while a payment event is being handled. Two ordinary ways:
>
> - **Deploy or restart:** the generated server has no SIGTERM handling, so in-flight requests are dropped (wasp-lang/wasp#592).
> - **Database drop mid-request** (from reading the code, not run): the second write fails, the cleanup `delete` in the `catch` fails against the same database, and the row stays.
>
> It's rare for any one payment, but silent and permanent: the user is charged, never credited, and no retry fixes it.
>
> On `main` this guards the credit grant for Stripe `invoice.paid`, Polar `order.paid`, Lemon Squeezy `order_created` and Paddle. In the 0.26 template from `wasp new -t saas`, every Stripe event goes through it. It's a different case from the one #732 accepts: one delivery at a time, and the first attempt never finishes.
>
> **Reproduce** (puts the row in the state a crash leaves)
>
> App from `wasp new -t saas` (Wasp 0.26.2), with `STRIPE_WEBHOOK_SECRET=whsec_stutter_local` and `PAYMENTS_CREDITS_10_PLAN_ID=price_credits_10` in `.env.server`, and a user whose `paymentProcessorUserId` is `cus_team1`:
>
> ```bash
> git clone --depth 1 https://github.com/Leo-Zh9/stutter && cd stutter/targets/open-saas/repro-claim
> psql "$DATABASE_URL" -f stuck-claim.sql      # ProcessedWebhookEvent row for evt_inv_1
> BASE_URL=http://localhost:3001 ./repro.sh    # invoice.paid, Credits 10 -> HTTP 204
> psql "$DATABASE_URL" -c "SELECT credits, \"datePaid\" FROM \"User\" WHERE \"paymentProcessorUserId\" = 'cus_team1'"
> ```
>
> **Expected:** credits +10 and `datePaid` set, as when the row isn't there. **Actual:** 204, credits unchanged, `datePaid` null.
>
> Found while bug hunting with [Stutter](https://github.com/Leo-Zh9/stutter), a webhook replay tool I built. Killing the server right after the first commit lost the credits in 3 of 3 runs.
>
> **Possible fix**
>
> Record the event and grant the credits in one transaction, so a crash rolls back both and the redelivery runs again:
>
> ```ts
> await prisma.$transaction(async (tx) => {
>   await tx.processedWebhookEvent.create({ data: webhookEvent });
>   await tx.user.update({ /* recordUserPayment */ });
> });
> ```
