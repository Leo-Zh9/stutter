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

- **Branch:** `fix/stripe-deleted-before-created` in a local clone at `~/oss/better-auth`. Commit `3d7593b`, on top of `main` at `8f192d7`.
- **Change:** `onSubscriptionDeleted`'s "Subscription not found" branch now saves the subscription as canceled, using the same checks `onSubscriptionCreated` uses (the customer maps to a user or organization, an item matches a configured plan, and there is no checkout `subscriptionId` in the metadata). The late `created` then finds the row by `stripeSubscriptionId` and skips it, which it already did. If any check fails, the branch logs and returns as before. No Stripe API call is added.
- **Tests:** two cases in `packages/stripe/test/webhook.test.ts` with `@see .../issues/12642`. One delivers deleted then created and expects one canceled row. The other expects no row for an unknown customer. The first test fails on `main` and passes on the branch. All 201 stripe tests, `tsc`, biome and cspell pass. A patch changeset is included.

### Before and after, with the standalone repro

[targets/better-auth-repro](../../targets/better-auth-repro), unchanged. It uses better-auth and `@better-auth/core` 1.7.30 from npm, and `@better-auth/stripe` packed from each commit. Full outputs: [main-8f192d7.txt](../../targets/better-auth-repro/runs/main-8f192d7.txt), [fix-3d7593b.txt](../../targets/better-auth-repro/runs/fix-3d7593b.txt).

| Scenario | `main` 8f192d7, swapped order | Branch 3d7593b, swapped order | Stripe's order (both) |
|---|---|---|---|
| 1. Pro `updated` before its `created` | `sub_b` only (BUG) | `sub_b` only (BUG, not this fix) | `sub_a` starter, `sub_b` pro |
| 2. `deleted` before `created` | `sub_a starter active` (BUG) | `sub_a starter canceled` (OK) | `sub_a starter canceled` |

## PR to open (not opened)

Base: `better-auth/better-auth` `main`. Head: `Leo-Zh9/better-auth` `fix/stripe-deleted-before-created`.

**Title:** `fix(stripe): keep a subscription canceled when deleted arrives before created`

**Body:**

> Fixes scenario 2 of #12642. Scenario 1 is a separate cause, which #12695 covers.
>
> Stripe doesn't guarantee webhook order. For a subscription created outside checkout (Dashboard or API), `customer.subscription.deleted` can be processed before `customer.subscription.created`. Today `onSubscriptionDeleted` finds no row, logs "Subscription not found" and returns 200. The late `created` then inserts the subscription with the status from its payload, `active`, so a canceled subscription stays active and Stripe never retries anything.
>
> **Change.** In that not-found branch, `onSubscriptionDeleted` now saves the row `created` would have saved, already canceled, with the cancel and end dates from the `deleted` event. It uses the same checks `onSubscriptionCreated` does: the customer belongs to a user or organization, an item matches a configured plan, and the subscription has no checkout `subscriptionId` in its metadata. When any check fails it logs and returns as before. The late `created` then finds the row by `stripeSubscriptionId` and skips it, as it already does for existing rows. No Stripe API call is added and no other path changes.
>
> Two behaviour changes worth knowing:
>
> - A `deleted` event for a dashboard subscription the app has no row for, including one from before the plugin was set up, now saves a canceled row if its customer and plan resolve. Before, nothing was saved.
> - `onSubscriptionDeleted` fires for that row, and `onSubscriptionCreated` doesn't fire for it, because the late `created` skips.
>
> **Tests.** Two cases in `webhook.test.ts`: deleted then created leaves one canceled row and calls only `onSubscriptionDeleted`; a deleted event for an unknown customer saves nothing. The first fails on `main`. I also ran the standalone repro from #12642 against the packed package: on `main` the swapped order ends `sub_a starter active`, and with this change it ends `sub_a starter canceled`, the same as Stripe's order.
