# better-auth: `@better-auth/stripe` webhook ordering

stutter found four root causes in `@better-auth/stripe` through [kriasoft/react-starter-kit](react-starter-kit.md). This page tracks where each one stands upstream, and holds a fix for the one nobody else is working on.

## Status of the four causes (checked 2026-12-15)

| Cause (numbering from [react-starter-kit.md](react-starter-kit.md#root-causes-read-after-the-push)) | Upstream | Status |
|---|---|---|
| 1. A late `updated` overwrites newer state | [#12255](https://github.com/better-auth/better-auth/issues/12255), fix PR [#12267](https://github.com/better-auth/better-auth/pull/12267) | Open. #12255 was closed when [#13317](https://github.com/better-auth/better-auth/pull/13317) merged on 2026-12-11, and reopened when [#13350](https://github.com/better-auth/better-auth/pull/13350) reverted #13317 the same day. |
| 2. A `deleted` for a row that doesn't exist yet is dropped, so the late `created` saves a live subscription | [#12642](https://github.com/better-auth/better-auth/issues/12642) scenario 2 (filed by me) | Open. No PR. Fix below, on a local branch, not opened. |
| 3. An `updated` with no row is acknowledged and dropped | [#10534](https://github.com/better-auth/better-auth/issues/10534), fix PR [#11943](https://github.com/better-auth/better-auth/pull/11943) | Open. |
| 4. The customer fallback rewrites another subscription's row | [#12642](https://github.com/better-auth/better-auth/issues/12642) scenario 1, fix PR [#12695](https://github.com/better-auth/better-auth/pull/12695) | Open. #13317 addressed it and was reverted by #13350. |

**Releases.** The latest release is v1.7.30 (2026-12-07), and the latest beta is v1.8.0-beta.13 (2026-12-07). Neither contains a fix for any of the four. On 2026-12-14 the maintainers reverted most of what had landed on `main` since v1.7.30 ([#13387](https://github.com/better-auth/better-auth/pull/13387)), saying many changes were too broad for a patch release. That is why the fix below touches one branch of one handler.

## The fix for cause 2

- **Branch:** `fix/stripe-deleted-before-created` in a local clone at `~/oss/better-auth`. Commit `d349fb3`, on top of `main` at `8f192d7`.
- **Change:** `onSubscriptionDeleted`'s "Subscription not found" branch now saves the subscription as canceled, using the same checks `onSubscriptionCreated` uses (the customer maps to a user or organization, an item matches a configured plan, and there is no checkout `subscriptionId` in the metadata). The late `created` then finds the row by `stripeSubscriptionId` and skips it, which it already did. If any check fails, the branch logs and returns as before. No Stripe API call is added.
- **Tests:** two cases in `packages/stripe/test/webhook.test.ts` with `@see .../issues/12642`. One delivers deleted then created and expects one canceled row. The other expects no row for an unknown customer. The first test fails on `main` and passes on the branch. All 201 stripe tests, `tsc`, biome and cspell pass. A patch changeset is included.

### Before and after, with the standalone repro

[targets/better-auth-repro](../../targets/better-auth-repro), unchanged. It uses better-auth and `@better-auth/core` 1.7.30 from npm, and `@better-auth/stripe` packed from each commit. Full outputs: [main-8f192d7.txt](../../targets/better-auth-repro/runs/main-8f192d7.txt), [fix-d349fb3.txt](../../targets/better-auth-repro/runs/fix-d349fb3.txt).

| Scenario | `main` 8f192d7, swapped order | Branch d349fb3, swapped order | Stripe's order (both) |
|---|---|---|---|
| 1. Pro `updated` before its `created` | `sub_b` only (BUG) | `sub_b` only (BUG, not this fix) | `sub_a` starter, `sub_b` pro |
| 2. `deleted` before `created` | `sub_a starter active` (BUG) | `sub_a starter canceled` (OK) | `sub_a starter canceled` |

### Before and after, on a real app

The same hunt as [react-starter-kit.md](react-starter-kit.md) (its 16-event trace, every single fault), with better-auth 1.7.30 from npm and `@better-auth/stripe` packed from each commit ([tarballs](../../targets/react-starter-kit/tarballs)). Results: [main](../../targets/react-starter-kit/hunt-ba1730-main/REPORT.md), [fix](../../targets/react-starter-kit/hunt-ba1730-fix/REPORT.md). The fix run's report names commit 3d7593b, which has the same tree as d349fb3; the commit was amended only to fix its message.

| `@better-auth/stripe` | Failing reorders (of 23) | Whose smallest case is cause 2 alone |
|---|---|---|
| `main` 8f192d7 | 15 | 3: `reorder(#0,#4)`, `(#5,#7)`, `(#5,#8)`, e.g. `deleted(sub_two_a)` then `created(sub_two_a)` leaves it active |
| fix d349fb3 | 13 | 0 |

The fix doesn't make those three pairs pass. In the full trace, moving `deleted` early also puts it ahead of older `updated` events, and those now find the canceled row and overwrite it (cause 1, #12255), or hit the customer fallback (cause 4, #12642 scenario 1). Their smallest cases grow from two events to three, for example `deleted(sub_two_a)`, `updated(sub_two_a, active)`, `created(sub_two_a)`. Two pairs stop failing. In `(#5,#9)` a late `created(sub_two_a)` no longer brings back a subscription whose `deleted` came first. In `(#7,#9)`, `updated(sub_two_b)` still rewrites `sub_two_a`'s row through the fallback (cause 4), but the late `deleted(sub_two_a)` now saves the canceled row the rewrite removed, so the end state happens to match. That hides cause 4 in this one order without fixing it. Lost, concurrent and crash faults: 0 failures in both runs.

So on a real app the fix removes cause 2 and nothing else. Cause 1 needs #12267 or the redo of #13317, and cause 4 needs #12695.

## PR to open (not opened)

Written to match recently merged fix PRs from outside contributors, such as #11469, #12866, #11347 and #10605: from a fork, a Conventional Commit title with the package as scope, one patch changeset, the test in the package's `test/` folder, `## Summary` then the issue link then `## Validation`, and a few hundred lines at most. This one is +238/-2 across 3 files. None of those PRs was opened as a draft; this one starts as a draft until Leo marks it ready.

Base: `better-auth/better-auth` `main`. Head: `Leo-Zh9/better-auth` `fix/stripe-deleted-before-created`.

**Title:** `fix(stripe): keep a subscription canceled when deleted arrives before created`

**Body:**

> ## Summary
>
> - Stripe doesn't guarantee webhook order. For a subscription created outside checkout (Dashboard or API), `customer.subscription.deleted` can be processed before `customer.subscription.created`. Today `onSubscriptionDeleted` finds no row, logs "Subscription not found" and returns 200, then the late `created` inserts the subscription as `active`. The canceled subscription stays active, and Stripe has nothing to retry.
> - In that not-found branch, `onSubscriptionDeleted` now saves the row `created` would have saved, already `canceled`, with the cancel and end dates from the event. It uses the same checks as `onSubscriptionCreated`: the customer belongs to a user or organization, an item matches a configured plan, and there is no checkout `subscriptionId` in the metadata. If any check fails, it logs and returns as before. The late `created` then finds the row by `stripeSubscriptionId` and skips it, as it already does. No Stripe API call is added and no other path changes.
> - Two tests and a patch changeset for `@better-auth/stripe`.
>
> Fixes scenario 2 of #12642. Scenario 1 is a different cause, which #12695 covers.
>
> Found while bug hunting with [Stutter](https://github.com/Leo-Zh9/stutter), a webhook replay tool I built.
>
> ## Validation
>
> - The new deleted-then-created test fails on `main` (the row ends `active`) and passes with the fix.
> - `pnpm vitest packages/stripe --run`: 201 passed across 11 files.
> - `tsc --build packages/stripe`, `biome ci --error-on-warnings packages/stripe` and cspell pass.
> - The standalone repro from #12642, run against the packed package: on `main` the swapped order ends `sub_a starter active`; with this change it ends `sub_a starter canceled`, the same as Stripe's order.
> - On a real app (kriasoft/react-starter-kit, a 16-event trace with every pair of same-customer events swapped), failing orders go from 15 to 13, and none of the 13 comes down to this cause any more. The rest are a late `updated` overwriting the canceled row (#12255) and the customer fallback (#12642 scenario 1).
>
> ## Behaviour changes
>
> - A `deleted` event for a dashboard subscription the app has no row for, including one from before the plugin was set up, now saves a canceled row if its customer and plan resolve. Before, nothing was saved.
> - `onSubscriptionDeleted` fires for that row, and `onSubscriptionCreated` doesn't, because the late `created` skips.
