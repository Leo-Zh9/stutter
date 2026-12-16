# boxyhq/saas-starter-kit

| | |
|---|---|
| Repo | [boxyhq/saas-starter-kit](https://github.com/boxyhq/saas-starter-kit), 4,977 stars, 1,241 forks (read 2026-11-14) |
| Version | pinned commit `abc9b686823cbfb4973c79bc36fea37a3244be6c` (2026-05-08, latest on `main`) |
| Code changed | none |
| Stack | Next.js 15.5 (pages router), Prisma 6.10, `stripe@17.7.0`, API version `2025-02-24.acacia` |
| Config | [targets/boxyhq/stutter.json](../../targets/boxyhq/stutter.json) |
| Results | [targets/boxyhq/hunt/REPORT.md](../../targets/boxyhq/hunt/REPORT.md) |

## The contract checked, and where the hypothesis came from

The contract is the same as for [saas-starter](saas-starter.md): Stripe documents at-least-once, unordered webhook delivery, with retries for up to three days.

The hypothesis also came from reading the code before the run:

- `customer.subscription.deleted` hard-deletes the subscription row;
- a later `customer.subscription.updated` for a row that no longer exists falls back to `handleSubscriptionCreated`, which hard-codes `active: true`.

stutter's part was to confirm this under Stripe's delivery contract, try every redelivery, concurrent redelivery, reorder pair and crash point, shrink each failure, and produce curl reproductions. Effect 3 below, a trial that ended unpaid becoming active, was not anticipated.

## Setup

- **Build.** As with saas-starter, `next build --experimental-build-mode=compile` skips prerendering, so nothing calls the live Stripe API.
- **Database.** Each run gets a template built by the project's own `prisma migrate deploy` (12 migrations), plus a labelled fixture of five teams with a Stripe `billingId` ([fixtures.sql](../../targets/boxyhq/fixtures.sql)).
- **Events.** The same 16 lifecycle events as saas-starter, in the `2025-02-24.acacia` shape that `stripe@17.7.0` pins: `current_period_*` on the subscription object, which is where this handler reads them.
- **Recording.** The events are signed with the project's own SDK, and every one got HTTP 200 in order.

## Results

| Fault | Schedules | Fired | Changed the final state |
|---|---|---|---|
| lost (redelivery) | 16 | 16 | 0 |
| concurrent redelivery | 16 | 16 | 0 |
| reorder | 23 | 23 | 11 (7 more are no-op pairs) |
| crash after commit | 16 | 16 | 0 |

Duplicates and crashes are harmless here. A second `created` hits the primary key, the handler answers 400, and Stripe-style retries end in the same state. **Ordering is not.** The 11 failing reorders shrink to 3 distinct end-state changes. Every finding reproduced in 10 of 10 fresh replays, and by the curl script `repro.sh` in 10 of 10 trials on fresh databases:

1. **A canceled subscription comes back as active.** The `deleted` event arrives before an earlier `created` or `updated`. The delete finds nothing to delete, and the late event then creates the row with `active: true`.
2. **A resubscribed team keeps its old canceled subscription marked active.** The team cancels A and subscribes to B. If A's `deleted` arrives before A's own `created` or `updated`, A ends up recreated and active next to B. Features that check for any active subscription would see two.
3. **A trial that ended unpaid becomes active.** If `updated(unpaid)` arrives before `created(trialing)`, the handler finds no row and creates one with `active: true`, ignoring the event's status. The late `created` then fails on the primary key, and every Stripe retry fails the same way, so the subscription stays active.

## Root cause

[`pages/api/webhooks/stripe.ts`](https://github.com/boxyhq/saas-starter-kit/blob/abc9b686823cbfb4973c79bc36fea37a3244be6c/pages/api/webhooks/stripe.ts):

- **line 61:** `deleted` removes the row (`deleteMany`), so no record says the subscription ended, and a late event cannot tell it is stale;
- **lines 91-97:** `handleSubscriptionUpdated` treats a missing row as new and calls `handleSubscriptionCreated`;
- **line 124:** `handleSubscriptionCreated` writes `active: true` whatever the event's status.

Following Stripe's advice, the fix is to retrieve the subscription from the API and upsert its current status. At minimum: keep canceled subscriptions as rows with `active: false` rather than deleting them, and derive `active` from `status` in every path.

Also seen while reading the code, and not a stutter finding because it is the same with or without faults: a subscription created in `trialing` status is stored as `active: true`.

## Upstream status (checked 2026-12-15)

- `main` is still `abc9b68`, the commit hunted above (`git ls-remote`, 2026-12-15), so the hunt and its 10/10 reproductions are on current `main`. On 2026-12-15 I re-ran the two `repro.sh` scripts the draft names against a build of that commit, each on a fresh database with [scripts/recheck-repro.py](../../scripts/recheck-repro.py). finding-1: `sub_one_a` active against no row in Stripe's order. finding-7: `sub_four_a` active, with the late `created` answered 400, against inactive in Stripe's order.
- No issue reports this. I went through every issue and PR in the repo that mentions Stripe, webhooks or subscriptions (2026-12-15).
- One open PR by another contributor, [#2585](https://github.com/boxyhq/saas-starter-kit/pull/2585), not reviewed. In `handleSubscriptionUpdated`'s missing-row branch it re-reads the subscription from Stripe and returns if it is `canceled` or `incomplete_expired`. What it covers was decided by reading its diff against each finding's minimal pair, not by running it (it calls Stripe's API, which an offline run can't answer):
  - **Covered:** findings 2, 3, 4, 6, 10 and 11, where a late `updated` follows `deleted`.
  - **Not covered:** findings 1, 5, 8 and 9, where a late `created` follows `deleted`, because `created` goes straight to `handleSubscriptionCreated`, which #2585 doesn't touch. Finding 7 is not covered either: `updated(unpaid)` before `created(trialing)` still creates the row with `active: true`, since `unpaid` isn't one of the two statuses it skips.
- The last commit on `main` is from 2026-05-08, all dependency bumps.

**Classification:** filed on 2026-12-16 as [#2590](https://github.com/boxyhq/saas-starter-kit/issues/2590), from the draft below. Effect 1 through `created`, effect 2 and effect 3 stay open even if #2585 merges.

**Live repro of #2590 (2026-12-16).** Run against the production build at `abc9b68`, each order on a fresh database, with `scripts/recheck-repro.py boxyhq finding-1`. Raw output: [issue-2590-run.txt](../evidence/boxyhq/issue-2590-run.txt). The page in the screenshot is rendered from that output.

Why the billing page shows it: `getByCustomerId` ([models/subscription.ts#L48-L54](https://github.com/boxyhq/saas-starter-kit/blob/abc9b686823cbfb4973c79bc36fea37a3244be6c/models/subscription.ts#L48-L54)) returns every row for the team, whatever `active` says. `/api/teams/[slug]/payments/products` passes the rows to `ProductPricing`, which shows a disabled "Current" button for any price that has a row ([ProductPricing.tsx#L45](https://github.com/boxyhq/saas-starter-kit/blob/abc9b686823cbfb4973c79bc36fea37a3244be6c/components/billing/ProductPricing.tsx#L45), [#L72-L75](https://github.com/boxyhq/saas-starter-kit/blob/abc9b686823cbfb4973c79bc36fea37a3244be6c/components/billing/ProductPricing.tsx#L72-L75)). A screenshot of the billing page itself needs a signed-in test account, which I haven't created.

![boxyhq #2590 live repro](../evidence/boxyhq/issue-2590.jpg)

**Correction (2026-12-16, after a reachability check of the filed issue).**

- **What the user sees:** the kit never reads `active`. The visible harm is the subscription row coming back: the billing page shows the plan as current, and the team can't buy it again.
- **Team payments:** they turn on whenever the Stripe keys are set, not through `FEATURE_TEAM_PAYMENTS`.
- **Effect 3** (unpaid trial) is unlikely in practice.

The filed issue below carries these corrections.

## Issue draft (filed)

There is no issue template. [CONTRIBUTING.md](https://github.com/boxyhq/saas-starter-kit/blob/main/CONTRIBUTING.md) asks for reproducible, specific, single-bug reports, so this covers one cause: the handler trusts delivery order.

As filed and later corrected after a reachability check (2026-12-16): [boxyhq/saas-starter-kit#2590](https://github.com/boxyhq/saas-starter-kit/issues/2590).

**Title:** Out-of-order Stripe webhooks bring back deleted subscriptions, and the billing page shows the plan as current

**Body:**

>
> Stripe doesn't guarantee webhook delivery order, and it retries failed deliveries for up to three days ([Stripe docs](https://docs.stripe.com/webhooks#event-ordering)). In [`pages/api/webhooks/stripe.ts`](https://github.com/boxyhq/saas-starter-kit/blob/abc9b686823cbfb4973c79bc36fea37a3244be6c/pages/api/webhooks/stripe.ts):
>
> - `customer.subscription.deleted` deletes the row (line 61, `deleteMany` in `models/subscription.ts`), so nothing records that the subscription ended;
> - a later `created`, or an `updated` that finds no row (lines 91-97), goes through `handleSubscriptionCreated`, which writes `active: true` whatever the event's status (line 124).
>
> On `main` (abc9b68), with signed test events:
>
> The kit doesn't read `active` anywhere, so the visible effect is that a deleted subscription's row reappears: the billing page marks that plan as Current and disables buying it again.
>
> 1. `deleted` processed before the same subscription's `created` leaves the row in place after the cancel.
> 2. A team that cancels subscription A and subscribes to B ends with rows for both A and B if A's `created` arrives after A's `deleted`.
> 3. `updated` processed before `created` creates the row; the late `created` then fails on the primary key and answers 400 on every retry. (The `unpaid` variant needs a `created` delayed past the trial, so it's unlikely within Stripe's 3-day retry window.)
>
> **Reproduction of case 1** (two signed events, curl and openssl only):
>
> ```bash
> git clone --depth 1 https://github.com/Leo-Zh9/stutter
> cd stutter/targets/boxyhq/hunt/finding-1   # repro.sh, 0.json (created, trialing), 4.json (deleted)
> ```
>
> In a kit checkout with the Stripe keys set (team payments turn on whenever they are) and `STRIPE_WEBHOOK_SECRET=whsec_stutter_local` in `.env` (don't run `stripe listen`, which replaces the secret), run `npx prisma migrate deploy`, add a team that has been through checkout, and start the app with `npm run dev`:
>
> ```sql
> INSERT INTO "Team" (id, name, slug, "billingId", "billingProvider") VALUES ('team_1', 'Team 1', 'team-1', 'cus_team1', 'stripe');
> ```
>
> ```bash
> BASE_URL=http://localhost:4002 ./repro.sh          # 4.json (deleted), then 0.json (created)
> psql "$DATABASE_URL" -c 'SELECT id, active FROM "Subscription"'
> #     id     | active
> #  sub_one_a | t
> ```
>
> Delete the row and run `./repro.sh clean` (created, then deleted): no row is left. Both deliveries return 200 in both orders. Case 3 is `finding-7` next to it (`updated(unpaid)` then `created(trialing)`), where the `created` answers 400.
>
> Found while bug hunting with [Stutter](https://github.com/Leo-Zh9/stutter), a webhook replay tool I built. Each case reproduced 10 times out of 10 on fresh databases.
>
> **Possible fix.** Stripe's advice is to read the subscription from the API in the handler and save its current status. A smaller fix that needs no API call:
>
> - in `deleted`, keep the row and set `active: false` (upserting it if it doesn't exist yet) instead of deleting it;
> - in `handleSubscriptionCreated`, upsert with an empty `update`, so a late `created` doesn't overwrite a row that already exists, and set `active` from `status` the way `handleSubscriptionUpdated` does.
>
> #2585 adds a Stripe re-read to the missing-row branch of `handleSubscriptionUpdated`. That fixes a late `updated` after `deleted`, but not a late `created` (cases 1 and 2), and not case 3, since `unpaid` passes its check and the row is still created with `active: true`.

