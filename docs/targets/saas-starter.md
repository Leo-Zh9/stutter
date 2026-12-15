# nextjs/saas-starter

| | |
|---|---|
| Repo | [nextjs/saas-starter](https://github.com/nextjs/saas-starter), 16,252 stars, 2,747 forks (read 2026-11-14) |
| Version | pinned commit `6e33e58b1e553a41fe22e6b941a7229a002de361` (2025-12-11, latest on `main`); the repo has no releases |
| Code changed | none |
| Stack | Next.js 15.6 canary, Drizzle ORM on postgres.js, `stripe@18.1.0`, API version `2025-04-30.basil` |
| Config | [targets/saas-starter/stutter.json](../../targets/saas-starter/stutter.json) |
| Results | [targets/saas-starter/hunt/REPORT.md](../../targets/saas-starter/hunt/REPORT.md) |

## The contract checked, and where the hypothesis came from

**The contract is Stripe's.** In its [Event ordering](https://docs.stripe.com/webhooks#event-ordering) section, Stripe says it "doesn't guarantee the delivery of events in the order that they're generated". Its docs also say endpoints may receive the same event more than once, and that failed deliveries are retried for up to three days. A retried delivery can therefore land after newer events.

**The hypothesis came from reading the code.** In the plan written before any run, `handleSubscriptionChange` was flagged as order-dependent, because it writes the status from the event with no comparison against current state. stutter's part was to:

- confirm the hypothesis under Stripe's delivery contract;
- try every redelivery, concurrent redelivery and reorder pair;
- shrink each failure and produce a curl reproduction;
- report anything else it found.

The cross-subscription effect (2 and 3 below) was not in the plan. It came from a second reading of the same function before the run, which is why the lifecycles include a cancel-and-resubscribe case. Effect 3, the wrong plan, was not anticipated.

## Setup

- **Build.** `next build` prerenders `/pricing`, which calls the live Stripe API. Rather than give it a real key, stutter builds with `next build --experimental-build-mode=compile`, which skips prerendering, then runs `next start`. The webhook route is dynamic either way.
- **Database.** Each run gets a template built by the project's own `drizzle-kit migrate`. The template also holds a labelled fixture: five teams that already have a `stripe_customer_id`, the state checkout leaves behind ([fixtures.sql](../../targets/saas-starter/fixtures.sql)).
- **Events.** There are 16 synthetic `customer.subscription.*` events across five lifecycles: trial conversion, a failed renewal that recovers, cancel and resubscribe, upgrade, and a trial ending unpaid. They are generated in the `2025-04-30.basil` shape, with `current_period_*` on subscription items ([lifecycles.mjs](../../targets/stripe/lifecycles.mjs)).
- **Recording.** During recording, each event is signed with the project's own pinned Stripe SDK. Every one got HTTP 200 in order, which is the pre-flight check.
- **Faults.** On replay, stutter re-signs each delivery at send time, and retries any non-2xx up to 5 times as Stripe does. Reorder pairs are any two events for the same Stripe customer.

## Results

| Fault | Schedules | Fired | Changed the final state |
|---|---|---|---|
| lost (redelivery) | 16 | 16 | 0 |
| concurrent redelivery | 16 | 9 (7 not fired: events the handler ignores never write) | 0 |
| reorder | 23 | 23 | 7 (12 more are no-op pairs: the handler ignores both events) |
| crash after commit | 9 (one per delivery that writes) | 9 | 0 |

Duplicates and crashes are harmless here, because every update is a single idempotent write. **Ordering is not.** The 7 failing reorders shrink to 3 distinct end-state changes. Every one reproduced in 10 of 10 fresh replays, and by the curl script `repro.sh` in 10 of 10 trials on fresh databases.

1. **A canceled subscription comes back as active** (findings 1, 2, 5, 6). If `customer.subscription.deleted` arrives before an earlier `updated` with status `active`, the team ends `active` with the old subscription id. The customer keeps paid access without paying. Minimal case: `updated(active)` and `deleted` for the same subscription, delivered swapped.
2. **A paying customer is marked canceled** (findings 4, 7). A team cancels subscription A and later subscribes to B. If A's `deleted` arrives after B's `updated(active)`, the team ends `canceled` with no subscription, while B is live and billing. Minimal case: two deliveries, `#9 updated(sub_two_b, active)` then `#7 deleted(sub_two_a)`.
3. **The team points at the wrong subscription and plan** (finding 3). A stale `updated` for the old subscription A, arriving after B's, sets the team to A's id and product.

The no-op pairs, such as events involving `past_due`, are reported separately and are not counted as passes. The handler ignores `past_due`, so their passing says nothing about ordering.

## Root cause

`handleSubscriptionChange` in [`lib/payments/stripe.ts:117-147`](https://github.com/nextjs/saas-starter/blob/6e33e58b1e553a41fe22e6b941a7229a002de361/lib/payments/stripe.ts#L117-L147) applies every `customer.subscription.updated` and `.deleted` event unconditionally:

- the status is written straight from the event payload (lines 131 and 139);
- nothing checks that `subscription.id` is the team's current `stripeSubscriptionId`, which is what causes effects 2 and 3;
- nothing checks whether the event is older than the state already stored, which is what causes effect 1.

Stripe advises against using `created` to order events, because distinct events can share a second. The fix it recommends is to treat the event as a signal and retrieve the subscription from the API before writing. A smaller guard closes effects 2 and 3: ignore events for a subscription that isn't the team's current one, unless the event activates it.

Unrelated and already reported upstream (#294, #295): `planName` is never set, because webhook payloads carry `plan.product` as an id string. This shows up as `plan_name: null` in both runs, so it is not a stutter finding.

## Upstream status (checked 2026-12-15)

- `main` is still `6e33e58`, the commit hunted above (`git ls-remote`, 2026-12-15), so the hunt and its 10/10 reproductions are on current `main`. On 2026-12-15 I re-ran the three `repro.sh` scripts the draft names against a build of that commit, each on a fresh database with [scripts/recheck-repro.py](../../scripts/recheck-repro.py). finding-4: `cus_team2 | null | canceled` against `sub_two_b | active` in Stripe's order. finding-1: `sub_one_a | active` against `null | canceled`. finding-3: `sub_two_a | prod_basic | active` against `sub_two_b | prod_plus | active`. Every delivery got 200.
- No issue reports this. I went through every issue and PR in the repo that mentions Stripe, webhooks or subscriptions (2026-12-15). #294, #295 and #299 are about `planName`, which is unrelated.
- Two open PRs by another contributor touch it, neither reviewed. What they cover was decided by reading their diffs against each finding's minimal pair, not by running them (both call Stripe's API, which an offline run can't answer):
  - [#300](https://github.com/nextjs/saas-starter/pull/300) stores the last applied `event.created` on the team and skips older events. That covers all three effects, with the one-second resolution of `event.created` as its stated limit.
  - [#301](https://github.com/nextjs/saas-starter/pull/301) re-reads the subscription from Stripe, which covers effects 1 and 3. It also returns early when `team.stripeSubscriptionId` differs from the event's subscription. In effect 2, B's `updated(active)` arrives while the team still points at A, so that check drops it with a 200, A's late `deleted` then cancels the team, and the paying team still ends `canceled`.
- The repo has had no merged change since 2025-12-11, so expect a slow answer either way.

**Classification:** fileable. The bug is open on `main` and has no issue; #300 is a candidate fix.

## Issue draft (not filed)

The repo has no issue template or CONTRIBUTING, so this is plain.

**Title:** Out-of-order subscription webhooks can reactivate canceled teams or cancel paying ones

**Body:**

> Stripe doesn't guarantee webhook delivery order, and it retries failed deliveries for up to three days, so an older event can arrive after a newer one ([Stripe docs](https://docs.stripe.com/webhooks#event-ordering)). `handleSubscriptionChange` ([lib/payments/stripe.ts#L117-L147](https://github.com/nextjs/saas-starter/blob/6e33e58b1e553a41fe22e6b941a7229a002de361/lib/payments/stripe.ts#L117-L147)) writes the event's status to the team without checking whether the event is older than what's stored, or whether it's about the team's current subscription.
>
> Three results on `main` (6e33e58), with signed test events and no other changes. Every delivery returns 200, so Stripe never retries:
>
> 1. `customer.subscription.deleted` processed before an earlier `customer.subscription.updated` (status `active`) for the same subscription leaves the team `active` after it canceled.
> 2. A team cancels subscription A and subscribes to B. If B's `updated(active)` is processed before A's `deleted`, the team ends `canceled` with no subscription while B is live and billing.
> 3. A stale `updated` for A processed after B's sets the team back to A's subscription and product.
>
> **Reproduction of case 2** (two signed events, curl and openssl only):
>
> ```bash
> git clone --depth 1 https://github.com/Leo-Zh9/stutter
> cd stutter/targets/saas-starter/hunt/finding-4   # repro.sh, 7.json (A deleted), 9.json (B updated)
> ```
>
> In a saas-starter checkout, set `STRIPE_WEBHOOK_SECRET=whsec_stutter_local` in `.env` (and don't run `stripe listen`, which replaces it), run `pnpm db:migrate`, add a team that has been through checkout, and start the app:
>
> ```sql
> INSERT INTO teams (name, stripe_customer_id) VALUES ('Team 2', 'cus_team2');
> ```
>
> ```bash
> BASE_URL=http://localhost:3000 ./repro.sh          # 9.json (B active), then 7.json (A deleted)
> psql "$POSTGRES_URL" -c "SELECT stripe_subscription_id, subscription_status FROM teams WHERE stripe_customer_id = 'cus_team2'"
> #  stripe_subscription_id | subscription_status
> #                         | canceled
> ```
>
> Reset the row (`UPDATE teams SET stripe_subscription_id = NULL, subscription_status = NULL WHERE stripe_customer_id = 'cus_team2'`) and run `./repro.sh clean`, which sends the same two events in Stripe's order: the team ends `sub_two_b`, `active`. Cases 1 and 3 have the same layout in `finding-1` and `finding-3` next to it.
>
> I found these with [stutter](https://github.com/Leo-Zh9/stutter), which replays recorded webhooks in every order against a fresh database. Each case reproduced 10 times out of 10.
>
> **Possible fix.** Stripe's own advice is to treat the event as a signal and read the subscription from the API before writing. A smaller fix is to store the last applied `event.created` on the team and ignore older events, which is what #300 does and which covers all three cases. #301 re-reads from Stripe, but its check that returns when `team.stripeSubscriptionId` differs from the event's subscription drops B's activation in case 2 if it arrives while the team still points at A, so case 2 still ends `canceled`.
