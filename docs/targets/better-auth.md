# better-auth: `@better-auth/stripe` webhook ordering

stutter found four root causes in `@better-auth/stripe` through [kriasoft/react-starter-kit](react-starter-kit.md). This page tracks where each one stands upstream, and holds a fix for the one nobody else is working on.

## Status of the four causes (checked 2026-12-15)

| Cause (numbering from [react-starter-kit.md](react-starter-kit.md#root-causes-read-after-the-push)) | Upstream | Status |
|---|---|---|
| 1. A late `updated` overwrites newer state | [#12255](https://github.com/better-auth/better-auth/issues/12255), fix PR [#12267](https://github.com/better-auth/better-auth/pull/12267) | Open. #12255 was closed when [#13317](https://github.com/better-auth/better-auth/pull/13317) merged on 2026-12-11, and reopened when [#13350](https://github.com/better-auth/better-auth/pull/13350) reverted #13317 the same day. |
| 2. A `deleted` for a row that doesn't exist yet is dropped, so the late `created` saves a live subscription | [#12642](https://github.com/better-auth/better-auth/issues/12642) scenario 2 (filed by me) | Open. My fix is draft PR [#13458](https://github.com/better-auth/better-auth/pull/13458), opened 2026-12-16. |
| 3. An `updated` with no row is acknowledged and dropped | [#10534](https://github.com/better-auth/better-auth/issues/10534), fix PR [#11943](https://github.com/better-auth/better-auth/pull/11943) | Open. |
| 4. The customer fallback rewrites another subscription's row | [#12642](https://github.com/better-auth/better-auth/issues/12642) scenario 1, fix PR [#12695](https://github.com/better-auth/better-auth/pull/12695) | Open. #13317 addressed it and was reverted by #13350. |

**Releases.** The latest release is v1.7.30 (2026-12-07), and the latest beta is v1.8.0-beta.13 (2026-12-07). Neither contains a fix for any of the four. On 2026-12-14 the maintainers reverted most of what had landed on `main` since v1.7.30 ([#13387](https://github.com/better-auth/better-auth/pull/13387)), saying many changes were too broad for a patch release. That is why the fix below touches one branch of one handler.

## The fix for cause 2

- **Branch:** `fix/stripe-deleted-before-created` in a local clone at `~/oss/better-auth`. Pushed to `Leo-Zh9/better-auth` as draft PR [#13458](https://github.com/better-auth/better-auth/pull/13458). Commit `1c4d2fc` (was `38cf6e1`; amended on 2026-12-16 to cut a two-line comment to one), on top of `main` at `bac4d2e`. +79/-7 across 3 files: 11 changed lines in `hooks.ts`, one test, one changeset.
- **Change:** when `onSubscriptionDeleted` finds no row, it runs `onSubscriptionCreated` with its own event first, then looks the row up again and applies the normal delete. `created` already does every check (customer, plan, checkout metadata) and saves the status from the payload, which for a `deleted` event is `canceled`. The late `created` then finds the row and skips it, as it already does for existing rows. If `created` wouldn't have saved a row, nothing changes. No Stripe API call is added.
- **Test:** one case in the existing "subscription deleted" block of `packages/stripe/test/webhook.test.ts`, with `@see .../issues/12642`. It fails on `main` (`expected 'active' to be 'canceled'`) and passes on the branch. All 200 stripe tests, `tsc --build packages/stripe`, `biome ci --error-on-warnings packages/stripe` and cspell pass.
- **Earlier version:** `d349fb3` did the same with a separate 75-line helper and two tests (+238/-2). It is kept as the local branch `backup/fix-d349fb3`. Both versions write the same row and skip the late `created` the same way. The standalone repro below was run on `38cf6e1`. The full real-app hunt below was run on `d349fb3`.

### Before and after, with the standalone repro

[targets/better-auth-repro](../../targets/better-auth-repro), unchanged. It uses better-auth and `@better-auth/core` 1.7.30 from npm, and `@better-auth/stripe` packed from each commit. Full outputs: [main-8f192d7.txt](../../targets/better-auth-repro/runs/main-8f192d7.txt), [fix-38cf6e1.txt](../../targets/better-auth-repro/runs/fix-38cf6e1.txt).

| Scenario | `main` 8f192d7, swapped order | Branch 38cf6e1, swapped order | Stripe's order (both) |
|---|---|---|---|
| 1. Pro `updated` before its `created` | `sub_b` only (BUG) | `sub_b` only (BUG, not this fix) | `sub_a` starter, `sub_b` pro |
| 2. `deleted` before `created` | `sub_a starter active` (BUG) | `sub_a starter canceled` (OK) | `sub_a starter canceled` |

![Scenario 2 before and after](../evidence/better-auth/pr-13458.jpg)

The screenshot shows a page rendered from the two recorded runs above.

### Before and after, on a real app

The same hunt as [react-starter-kit.md](react-starter-kit.md) (its 16-event trace, every single fault), with better-auth 1.7.30 from npm and `@better-auth/stripe` packed from each commit ([tarballs](../../targets/react-starter-kit/tarballs)). Results: [main](../../targets/react-starter-kit/hunt-ba1730-main/REPORT.md), [fix](../../targets/react-starter-kit/hunt-ba1730-fix/REPORT.md). The fix run's report names commit 3d7593b, which has the same tree as d349fb3; the commit was amended only to fix its message.

| `@better-auth/stripe` | Failing reorders (of 23) | Whose smallest case is cause 2 alone |
|---|---|---|
| `main` 8f192d7 | 15 | 3: `reorder(#0,#4)`, `(#5,#7)`, `(#5,#8)`, e.g. `deleted(sub_two_a)` then `created(sub_two_a)` leaves it active |
| fix d349fb3 | 13 | 0 |

The fix doesn't make those three pairs pass. In the full trace, moving `deleted` early also puts it ahead of older `updated` events, and those now find the canceled row and overwrite it (cause 1, #12255), or hit the customer fallback (cause 4, #12642 scenario 1). Their smallest cases grow from two events to three, for example `deleted(sub_two_a)`, `updated(sub_two_a, active)`, `created(sub_two_a)`. Two pairs stop failing. In `(#5,#9)` a late `created(sub_two_a)` no longer brings back a subscription whose `deleted` came first. In `(#7,#9)`, `updated(sub_two_b)` still rewrites `sub_two_a`'s row through the fallback (cause 4), but the late `deleted(sub_two_a)` now saves the canceled row the rewrite removed, so the end state happens to match. That hides cause 4 in this one order without fixing it. Lost, concurrent and crash faults: 0 failures in both runs.

A hunt of `38cf6e1` on 2026-12-16 ran every single fault and also counted 13 failing reorders. It stopped while verifying findings because the disk filled up, so its per-finding results aren't kept; the table above is from `d349fb3`.

So on a real app the fix removes cause 2 and nothing else. Cause 1 needs #12267 or the redo of #13317, and cause 4 needs #12695.

## The PR as opened

Modelled on recently merged fix PRs from outside contributors, mainly [#11469](https://github.com/better-auth/better-auth/pull/11469), [#12866](https://github.com/better-auth/better-auth/pull/12866) and [#9684](https://github.com/better-auth/better-auth/pull/9684) (stripe). better-auth has no PR template. Those PRs come from forks, use a Conventional Commit title scoped to the package, and have a `## Summary` of 2-3 bullets, a "Closes #N" line, a short `## Validation` (or `## Test plan`) naming the failing-before assertion and the commands run, and sometimes `## Breaking changes`. This one says "Fixes scenario 2 of #12642" instead of "Closes", so the issue stays open for scenario 1. The Stutter line is the only addition. It starts as a draft until Leo marks it ready.

Base: `better-auth/better-auth` `main`. Head: `Leo-Zh9/better-auth` `fix/stripe-deleted-before-created`.

**Title:** `fix(stripe): keep a subscription canceled when deleted arrives before created`

**Body:**

```markdown
## Summary

- Stripe doesn't guarantee webhook order. When `customer.subscription.deleted` arrives before `created` for a subscription made outside checkout, `onSubscriptionDeleted` finds no row, and the late `created` saves the subscription as `active`. This needs a create and cancel close together, or a failed `created` delivery retried after the cancel.
- If `deleted` finds no row, it now runs `onSubscriptionCreated` with its own event (status `canceled`), then the normal delete. The late `created` finds the row and skips.
- For that subscription, both `onSubscriptionCreated` and `onSubscriptionDeleted` callbacks now fire, as they would in order.

Fixes scenario 2 of #12642.

Found while bug hunting with [Stutter](https://github.com/Leo-Zh9/stutter), a webhook replay tool I built.

## Validation

- The new test fails on `main` (`expected 'active' to be 'canceled'`) and passes here.
- `pnpm vitest packages/stripe --run` (200 passed), `pnpm typecheck`, `biome ci --error-on-warnings` and cspell pass.
```

## Likely review questions on #13458

AI policy: better-auth allows AI-assisted contributions if the author can discuss them in depth. These are the answers.

- **Why call `onSubscriptionCreated` from the `deleted` handler instead of writing the row there?** It already does every check (subscriptions with checkout metadata, customer to user/org lookup, plan match, seats, trial dates), so reusing it keeps the change to a few lines. It saves the payload's status, which for a `deleted` event is `canceled`. The normal delete path then fills in the cancel and end dates.
- **Why not re-read the subscription from Stripe, as #13317 did for `updated`?** That adds an API call and a new failure mode to every delete. The `deleted` payload is already terminal, so it's enough to record the end state.
- **Why not return non-2xx so Stripe retries the `deleted` later, as #11943 does for updates?** The canceled subscription would stay live until the retry, which can be minutes or hours away. Deletes for subscriptions the app never tracked would also retry for three days.
- **What about checkout-created subscriptions?** If the payload has `metadata.subscriptionId`, `onSubscriptionCreated` finds that checkout row and skips. The second lookup by `stripeSubscriptionId` then misses, and the handler logs "not found" exactly as before. Behaviour is unchanged for that path.
- **Unknown customer or unconfigured plan?** `onSubscriptionCreated` returns without saving, so it's the same "not found" warning as today.
- **Callbacks?** For a subscription whose `deleted` arrives first, the app's `onSubscriptionCreated` now fires (with the canceled subscription and the `deleted` event), then `onSubscriptionDeleted`. That's the same pair it would see in order. Before, it saw only an `onSubscriptionCreated` for an `active` subscription.
- **Concurrent `deleted` and `created`?** Both could find no row and insert. The same race already exists between two concurrent `created` deliveries today; this change doesn't widen it.
- **Errors inside `onSubscriptionCreated`?** It catches and logs as it does today, and the second lookup returns null, so the delete handler ends as before.
