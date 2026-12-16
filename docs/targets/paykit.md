# getpaykit/paykit (blind target)

| | |
|---|---|
| Repo | [getpaykit/paykit](https://github.com/getpaykit/paykit), default branch `main` |
| Pinned | `c7572ff7e0116428a43a2f98ad25dc2c26c8927e`, from the blind screen |
| Code changed | none |
| App run | `apps/demo` (Next.js 16.3.5), which mounts the `paykitjs` handler at `/paykit/[[...slug]]`. Webhooks go to `/paykit/webhook`. |
| Stack | `paykitjs` 0.2.0, drizzle-orm 0.45, node-postgres, `stripe@19.3.1` under `packages/paykit`, Node 24.21 |
| Config | [stutter.json](../../targets/paykit/stutter.json), [fixtures.sql](../../targets/paykit/fixtures.sql) |
| Results | [hunt/REPORT.md](../../targets/paykit/hunt/REPORT.md), [hunt/results.json](../../targets/paykit/hunt/results.json), [record.log](../../targets/paykit/record.log), [hunt/workload-check.txt](../../targets/paykit/hunt/workload-check.txt) |

## Blind protocol

- **Pinned SHA.** `c7572ff7e0116428a43a2f98ad25dc2c26c8927e`. No other commit was checked out.
- **Push before any source reading.** Config, fixtures, trace and hunt results were pushed as `937067a` ("paykit blind hunt: config, fixtures, trace and results"). The handler and the code it calls were read only after that push.
- **What was read before the push.**
  - Docs: `README.md`, `AGENTS.md` and `CLAUDE.md` (which only includes `AGENTS.md`), `.env.example`, and `apps/web/content/docs/` pages `webhook-events.mdx`, `installation.mdx`, `quickstart.mdx`, `database.mdx`.
  - Schema: the four migration files `packages/paykit/src/database/migrations/0000` to `0003`. `schema.ts` was not opened.
  - Build config: `package.json` of `packages/paykit` and `apps/demo`, the root `packageManager` field, `pnpm-workspace.yaml`, `apps/demo/drizzle.config.ts`, `apps/demo/next.config.js`, and `scripts/load-root-env.js` (see deviations).
  - A file-name listing of the repo and of `e2e/`, and the version field of the installed `stripe` package.
  - Runtime output only: HTTP statuses, and the rows the app wrote to scratch databases during smoke runs, including `paykit_webhook_event.status`, `error` and `payload`.
- **Generator flags.** `--api basil` (`stripe` is pinned `^19.1.0` in `packages/paykit/package.json`). `--sdk /Users/leozhang/stutter/.targets/paykit/packages/paykit/node_modules/stripe` (the library's own copy, 19.3.1). `--customers` left at its default, `cus_team1` to `cus_team5`, which the fixtures hold.
- **Workload hash.** `targets/stripe/lifecycles.mjs: OK` before recording ([record.log](../../targets/paykit/record.log)) and before the hunt ([workload-check.txt](../../targets/paykit/hunt/workload-check.txt)).

## Setup

- **Fetch and build.** [scripts/fetch-targets.sh](../../scripts/fetch-targets.sh) clones the repo into `.targets/paykit`, runs `pnpm@12.4.2 install --frozen-lockfile`, then a compile-only `next build` of `apps/demo` with env validation skipped.
- **Start.** `next start` in `apps/demo`, with `PAYKIT_DATABASE_URL` and `AUTH_DATABASE_URL` set to the run's database and `STRIPE_WEBHOOK_SECRET=whsec_stutter_local`. Health is `GET /paykit/webhook`, which answers 404.
- **Database.** The template is built by `drizzle-kit migrate` with the demo's own `drizzle.config.ts`, which applies the library's four migrations.
- **Offline.** Before recording, the 16 events were delivered once directly to the app with a preload script that logged every socket connect and DNS lookup of every node process. The only connect was to `127.0.0.1:54329`, the project-local Postgres. The only lookup was `127.0.0.1`. Nothing called Stripe.
- **Fixtures.** Five `paykit_customer` rows with `stripe_customer_id` set, two `paykit_product` rows with `stripe_price_id` `price_prod_basic` and `price_prod_plus`, and one `paykit_subscription` row per Stripe subscription in the workload, keyed by `stripe_subscription_id`, status `incomplete`. A first smoke run without the subscription rows got 200 for all 16 events, logged them as `processed`, and wrote no subscription state. With the rows, the events update them.
- **Recording.** All 16 deliveries got HTTP 200 in order.
- **Oracle.** The first hunt run stopped at the stability check: `paykit_webhook_event.id` and `paykit_webhook_event.trace_id` are random ids minted in application code. Those two columns were added to `ignore`. Every other column of every row is compared, except timestamps.
- **Faults.** stutter re-signs each delivery at send time, retries any non-2xx up to 5 times, and reorders pairs of events for the same Stripe customer. `-lanes 2`, crash points included. The hunt took 547 s.

## Results

| Fault | Schedules | Fired | Changed the final state |
|---|---|---|---|
| lost (redelivery) | 16 | 16 | 0 |
| concurrent redelivery | 16 | 16 | 0 |
| reorder | 23 | 23 | 13 (0 no-op pairs) |
| crash after commit | 32 | 32 | 16 |

29 findings, which shrink to 26 distinct end-state changes. Every finding is 1-minimal and reproduced in 10 of 10 fresh replays. The 13 reorder findings are also reproduced by their curl script `repro.sh` in 10 of 10 trials on fresh databases. The 16 crash findings cannot be scripted with curl.

Duplicates are harmless: a redelivery hits the unique `stripe_event_id` and is skipped. Ordering and crashes are not.

## Effects

**Reorder, one subscription (9 findings, 8 effects).**

1. **A canceled subscription comes back.** An older event for the same subscription arriving after `customer.subscription.deleted` overwrites `canceled`. Customer 1's subscription ends `trialing` (finding 17), `active` (18, 20) or `past_due` (19). Customer 2's first subscription ends `active` (22), or `active` with `cancel_at_period_end` (25). Minimal case: `#4 deleted(sub_one_a)` then `#0 created(sub_one_a)`.
2. **A pending cancellation is lost** (finding 21). `#6 updated(sub_two_a, cancel_at_period_end: true)` then `#5 created(sub_two_a)` leaves `cancel_at_period_end` and `canceled` false.
3. **A subscription goes back to trialing** (28, 29). A late `created(trialing)` overwrites `unpaid` (28) or `active` (29).

**Reorder, two subscriptions of one customer (4 findings, 2 effects).**

4. **The customer's new subscription is ended by an event about the old one** (23, 24, 26, 27). Customer 2 cancels `sub_two_a` and starts `sub_two_b`. If an event for `sub_two_a` arrives after an event for `sub_two_b`, `sub_two_b` ends with status `ended`. With `#5 created(sub_two_a)` late (23, 24), `sub_two_a` also stays `active`. With `#6 updated(sub_two_a)` late (26, 27), only `sub_two_b` changes.

**Crash after commit 1 (16 findings, 16 effects).**

5. **The event is dropped and never applied.** For every one of the 16 events, a crash right after the first commit leaves the webhook row in `processing`, and the subscription change the event carries is never made. The retry gets 200.

## Root causes (M = 3)

1. **Subscription events are applied whatever their age.** For `created` and `updated`, the handler finds the row by `stripe_subscription_id` ([`subscription.service.ts:559-562`](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/subscription/subscription.service.ts#L559-L562)) and calls `syncSubscriptionFromProvider` ([`:602-605`](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/subscription/subscription.service.ts#L602-L605)). That function sets `status`, `canceled` and `cancel_at_period_end` from the payload with no condition ([`:1593-1605`](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/subscription/subscription.service.ts#L1593-L1605)). The event's `created` time is not carried into the action at all ([`stripe-provider.ts:517-535`](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/stripe/stripe-provider.ts#L517-L535)), and a row already `canceled` is not protected. The last event to arrive wins. Effects 1 to 3, findings 17 to 22, 25, 28, 29.
2. **Competing subscriptions are ended in arrival order.** After any non-terminal event, the handler ends every other active subscription of the customer in the same product group ([`subscription.service.ts:642-646`](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/subscription/subscription.service.ts#L642-L646), [`:688-703`](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/subscription/subscription.service.ts#L688-L703)). It does not ask which subscription is newer. So a late event about the old subscription ends the current one. A per-row event-time guard (the fix for cause 1) would not stop this: in findings 26 and 27 the late event is the only event for `sub_two_a` in the run. Effect 4, findings 23, 24, 26, 27.
3. **The claim is committed before the work, and a stuck claim blocks redelivery.** `beginWebhookEvent` inserts the event row with status `processing` as its own autocommit statement ([`webhook.service.ts:31-44`](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/webhook/webhook.service.ts#L31-L44)), outside the transaction that applies the event ([`:163`](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/webhook/webhook.service.ts#L163)). If the process dies between the two, a redelivery hits the unique index and may reclaim the row only if it is `failed` or has been `processing` for more than 5 minutes ([`:53-70`](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/webhook/webhook.service.ts#L53-L70)). Otherwise it is skipped as a duplicate ([`:151-154`](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/webhook/webhook.service.ts#L151-L154)) and answered 200, so Stripe stops retrying. Nothing else reprocesses a `processing` row. stutter retries at once, inside the 5-minute window. A redelivery that came after 5 minutes would reclaim the row and apply the event. Effect 5, findings 1 to 16.

## Failing pairs

| Finding | Pair (sent second first) | Cause |
|---|---|---|
| 17 | `#4 deleted(sub_one_a)`, `#0 created` | 1 |
| 18 | `#4`, `#1 updated(active)` | 1 |
| 19 | `#4`, `#2 updated(past_due)` | 1 |
| 20 | `#4`, `#3 updated(active)` | 1 |
| 21 | `#6 updated(sub_two_a, cancel_at_period_end)`, `#5 created` | 1 |
| 22 | `#7 deleted(sub_two_a)`, `#5 created` | 1 |
| 23 | `#8 created(sub_two_b)`, `#5 created(sub_two_a)` | 2 |
| 24 | `#9 updated(sub_two_b)`, `#5 created(sub_two_a)` | 2 |
| 25 | `#7 deleted(sub_two_a)`, `#6 updated` | 1 |
| 26 | `#8 created(sub_two_b)`, `#6 updated(sub_two_a)` | 2 |
| 27 | `#9 updated(sub_two_b)`, `#6 updated(sub_two_a)` | 2 |
| 28 | `#13 updated(sub_four_a, unpaid)`, `#12 created` | 1 |
| 29 | `#15 updated(sub_five_a, active)`, `#14 created` | 1 |

The other 10 reorder schedules fired and left the final state unchanged. None is a no-op pair. No pair for customer 3 (`sub_three_a`) fails.

## Repro counts

- Reorder findings 17 to 29: 10 of 10 fresh replays, and `repro.sh` (curl, fresh databases) 10 of 10.
- Crash findings 1 to 16: 10 of 10 fresh replays. Not scriptable with curl.
- All 29 verified 1-minimal.

## Deviations from the protocol

- **Subscription rows in the fixture.** The fixture holds `paykit_subscription` rows, not only customers and products. They are derived from the schema, and they stand for the state after checkout. Without them, the 16 events changed no subscription state. The fixture's comment says PayKit "does not create subscription rows from a webhook". After the push, the code shows that is only partly true: it inserts a row when the stored product is a plan in the app's in-code catalog ([`subscription.service.ts:577-596`](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/subscription/subscription.service.ts#L577-L596)). The demo's catalog is `free`, `pro` and `ultra`, and the fixture's products are `basic` and `plus`, so it never does here. The comment was left as pushed.
- **Branches the hunt did not reach.** Because the fixture's products are not catalog plans and neither is a free default, the "schedule the default plan" and "activate scheduled plan" branches did nothing in every run. Defects there would not show.
- **`ignore` columns.** Two columns were added to `ignore` after the first hunt run named them as unstable. That run produced no results.
- **Hash before the second hunt run.** The workload hash was checked before the first hunt run, not again before the second. It was checked again after the second run and still matched.
- **One file outside the read list.** `scripts/load-root-env.js` (it loads a root `.env` if one exists) was read before the push, because the demo's drizzle and next configs import it. It is a build helper, not application source, but the list does not name it.
- **Smoke runs before recording.** The workload was delivered directly three times to scratch databases to choose fixtures and to run the network check. Those runs are not part of the trace. The scratch databases were dropped.
- **`--sdk` as an absolute path.** A relative path did not resolve from the generator's own directory. It is the same copy.
- **`fetch-targets.sh` header.** The list of targets at the top of the script was not updated, because another hunter had uncommitted edits on those lines. Only the paykit section was committed.
- **API version.** The rule gives `--api basil` for `stripe` 18 or later, and the generator's events say `2025-04-30.basil`. But `stripe@19.3.1` pins `2025-10-29.clover`. The rule was applied as written. The handler reads `current_period_*` from the subscription items, where basil puts them, and does not check the label.

## Upstream status (checked 2026-12-15)

- `main` is still `c7572ff`, the commit hunted above (`git ls-remote`, 2026-12-15), so the hunt and its 10/10 reproductions are on current `main`. On 2026-12-15 I re-ran the two `repro.sh` scripts the ordering draft names against a build of that commit, each on a fresh database with [scripts/recheck-repro.py](../../scripts/recheck-repro.py). finding-17: `sub_one_a trialing`, not canceled, against `canceled` in Stripe's order. finding-26: `sub_two_b ended` against `active`. Every delivery got 200.
- No issue or PR touches webhook ordering, stale events or the claim row. I went through every issue and PR that mentions Stripe, webhooks, subscriptions, idempotency, duplicates, crashes or retries (2026-12-15). Open #221 is about unsigned replay payloads. Open #204 touches `webhook.service.ts` and `subscription.service.ts` for multi-item subscriptions, but changes neither the claim nor the sync.
- Cause 3 now has a standalone repro, [targets/paykit/repro-claim](../../targets/paykit/repro-claim). It was run once on 2026-12-15 against the same build. A control run without the stuck row applied the event (`sub_one_a` became `active`, event `processed`). The run with the row that a crash between the two commits leaves behind got HTTP 200, and `sub_one_a` stayed `incomplete` with the event still `processing`.
- The repo has no issue template or CONTRIBUTING. Its own issues use Conventional Commit style titles (`fix(web): ...`, `feat(pay): ...`), so the drafts do too. Causes 1 and 2 are both about delivery order and share a fix area, so they go in one issue. Cause 3 has a different trigger, repro and fix, so it gets its own.

**Classification:** filed on 2026-12-16 as [#222](https://github.com/getpaykit/paykit/issues/222) (ordering) and [#223](https://github.com/getpaykit/paykit/issues/223) (crash), both from the drafts below.

**Correction (2026-12-16, after a reachability check of the filed issues).**

- **Ordering, cause 1:** it needs a delayed or retried delivery; in-order traffic doesn't hit it.
- **Ordering, cause 2:** the trigger is a stale `created` or `updated` for the old subscription. A late `deleted` for it ends only that subscription.
- **Crash:** a manual Dashboard resend does not stop Stripe's automatic retries. The event is lost only when an automatic retry reaches a live instance within the 5 minutes; stutter's redelivery was inside that window.

The filed issues below carry these corrections.

**Live repro of #222 (2026-12-16).** Run against the demo's production build at `c7572ff`, each order on a fresh database, with `scripts/recheck-repro.py paykit finding-17` and `finding-26`. Raw output: [issue-222-run.txt](../evidence/paykit/issue-222-run.txt). The page in the screenshot is rendered from that output.

![paykit #222 live repro](../evidence/paykit/issue-222.jpg)

**Live repro of #223 (2026-12-16).** Run against the demo's production build at `c7572ff` with `scripts/recheck-repro.py paykit repro-claim … --state repro-claim/stuck-claim.sql`. Raw output: [issue-223-run.txt](../evidence/paykit/issue-223-run.txt). The screenshot below shows a page rendered from that output; paykit's demo has no page that shows webhook state.

![paykit #223 live repro](../evidence/paykit/issue-223.jpg)

## Issue draft 1 of 2 (filed): ordering

As filed and later corrected after a reachability check (2026-12-16): [getpaykit/paykit#222](https://github.com/getpaykit/paykit/issues/222).

**Title:** fix(paykit): out-of-order subscription webhooks can revive a canceled subscription or end the current one

**Body:**

>
> Stripe doesn't guarantee webhook delivery order, and it retries failed deliveries for up to three days ([Stripe docs](https://docs.stripe.com/webhooks#event-ordering)). Two things in `packages/paykit` depend on order:
>
> 1. **Late events overwrite newer state.** For `customer.subscription.created` and `updated`, the handler finds the row by `stripe_subscription_id` and `syncSubscriptionFromProvider` sets `status`, `canceled` and `cancel_at_period_end` from the payload with no condition ([subscription.service.ts#L1593-L1605](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/subscription/subscription.service.ts#L1593-L1605)). The event's `created` time isn't passed into the action ([stripe-provider.ts#L517-L535](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/stripe/stripe-provider.ts#L517-L535)), and a `canceled` row isn't protected. A `created` delivered after `deleted` brings the subscription back as `trialing` or `active`. This needs a delayed or retried delivery (Stripe retries failed deliveries for up to three days), not ordinary in-order traffic.
> 2. **An event about an old subscription ends the current one.** After any non-terminal event, the handler ends every other active subscription of the customer in the same group ([#L642-L646](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/subscription/subscription.service.ts#L642-L646), [#L688-L703](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/subscription/subscription.service.ts#L688-L703)), without asking which one is newer. A customer cancels A and subscribes to B. If a stale `created` or `updated` for A arrives after B's events, B is set to `ended`. (A late `deleted` for A goes through the delete path and ends only A.) A per-row time check wouldn't stop this, because the late event can be the only event for A.
>
> **Reproduction** (curl and openssl only), on `main` (c7572ff) with the demo app:
>
> ```bash
> git clone --depth 1 https://github.com/Leo-Zh9/stutter
> cd stutter/targets/paykit
> ```
>
> 1. In `apps/demo`, set `PAYKIT_DATABASE_URL`, `AUTH_DATABASE_URL` and `STRIPE_WEBHOOK_SECRET=whsec_stutter_local` (don't run `stripe listen`, which replaces it), and run `npx drizzle-kit migrate --config drizzle.config.ts`.
> 2. Load `fixtures.sql` from the folder above: five customers with a Stripe customer id, two products, and one `incomplete` subscription row per Stripe subscription, the state after checkout.
> 3. Start the demo (`pnpm dev`) and send the events:
>
> ```bash
> BASE_URL=http://localhost:3000 hunt/finding-17/repro.sh   # deleted(sub_one_a), then created(sub_one_a)
> BASE_URL=http://localhost:3000 hunt/finding-26/repro.sh   # created(sub_two_b), then updated(sub_two_a)
> psql "$PAYKIT_DATABASE_URL" -c "SELECT stripe_subscription_id, status, canceled FROM paykit_subscription WHERE stripe_subscription_id IN ('sub_one_a', 'sub_two_b')"
> #  sub_one_a | trialing | f     (canceled, t in Stripe's order)
> #  sub_two_b | ended    | f     (active in Stripe's order)
> ```
>
> Each script takes `clean` to send the same events in Stripe's order on a fresh database. Every delivery returns 200, so Stripe never retries.
>
> Found while bug hunting with [Stutter](https://github.com/Leo-Zh9/stutter), a webhook replay tool I built. 13 reorders fail, each 10 times out of 10 on fresh databases; the full list is in [this write-up](https://github.com/Leo-Zh9/stutter/blob/main/docs/targets/paykit.md).
>
> **Possible fix.** For 1: carry the event's `created` into the sync action and skip events older than the last one applied to the row, and never move a `canceled` row back to a live status. Stripe's alternative is to re-read the subscription from the API before writing. For 2: only end other subscriptions when the event is about the subscription that is newer, for example by comparing the subscriptions' own `created` (start) times rather than the arrival order of events.

## Issue draft 2 of 2 (filed): crash between the two commits

As filed and later corrected after a reachability check (2026-12-16): [getpaykit/paykit#223](https://github.com/getpaykit/paykit/issues/223).

**Title:** fix(paykit): a webhook claimed before a crash is skipped as a duplicate for 5 minutes and answered 200

**Body:**

>
> `beginWebhookEvent` inserts the event row with status `processing` as its own statement ([webhook.service.ts#L31-L44](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/webhook/webhook.service.ts#L31-L44)), before the transaction that applies the event ([#L163](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/webhook/webhook.service.ts#L163)). If the process dies between the two, which a deploy, an OOM kill or a serverless timeout can do, the row stays `processing`. A redelivery hits the unique index and may reclaim the row only if it is `failed` or has been `processing` for more than 5 minutes ([#L53-L70](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/webhook/webhook.service.ts#L53-L70)). Otherwise it is logged as a duplicate and answered 200 ([#L151-L154](https://github.com/getpaykit/paykit/blob/c7572ff7e0116428a43a2f98ad25dc2c26c8927e/packages/paykit/src/webhook/webhook.service.ts#L151-L154)), so Stripe stops retrying and the event is never applied.
>
> How much this matters depends on timing. A redelivery more than 5 minutes after the claim reclaims the row and applies the event. An automatic retry that reaches a live instance inside the 5 minutes (likely on multi-instance or serverless hosts) is answered 200 with nothing done, and Stripe then stops retrying. A manual resend from the Dashboard doesn't stop Stripe's automatic retries.
>
> **Reproduction** without killing anything: put the row in the state the crash leaves, then deliver the event once.
>
> ```bash
> git clone --depth 1 https://github.com/Leo-Zh9/stutter
> cd stutter/targets/paykit
> ```
>
> In `apps/demo`, set `PAYKIT_DATABASE_URL`, `AUTH_DATABASE_URL` and `STRIPE_WEBHOOK_SECRET=whsec_stutter_local`, run `npx drizzle-kit migrate --config drizzle.config.ts`, load `fixtures.sql` from the folder above (customers, products and one `incomplete` subscription row each), and start the demo with `pnpm dev`. Then:
>
> ```bash
> psql "$PAYKIT_DATABASE_URL" -f repro-claim/stuck-claim.sql   # a 'processing' row for evt_0001, as a crash leaves it
> BASE_URL=http://localhost:3000 repro-claim/repro.sh            # evt_0001 -> HTTP 200
> psql "$PAYKIT_DATABASE_URL" -c "SELECT status FROM paykit_subscription WHERE stripe_subscription_id = 'sub_one_a'" -c "SELECT stripe_event_id, status FROM paykit_webhook_event"
> #  incomplete                (active without the stuck row)
> #  evt_0001 | processing
> ```
>
> Found while bug hunting with [Stutter](https://github.com/Leo-Zh9/stutter), a webhook replay tool I built. It kills the app right after the claim commits and redelivers. With the redelivery inside the 5 minutes, all 16 events in its workload were dropped, each 10 times out of 10.
>
> **Possible fix.** Insert the claim inside the same transaction that applies the event, so a crash rolls both back and the redelivery starts over. If the claim has to stay visible outside the transaction for failure logging, answer a redelivery that finds a fresh `processing` row with a non-2xx status rather than 200, so Stripe keeps retrying until the 5-minute reclaim applies.

