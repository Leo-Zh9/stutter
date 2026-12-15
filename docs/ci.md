# Running stutter in CI

stutter replays a recorded trace of your service with every redelivery, concurrent duplicate, reorder and crash point it can find, and fails when one of them leaves the database different from the fault-free run. In CI it is one step.

You record the trace once, on your machine. CI only replays it, so it needs no Stripe account, no network and no secrets.

## What your service needs

- It keeps its state in PostgreSQL and reads the database address from the environment or its command line.
- It can be started from a command, listens on an address it is given, and answers some path with a status below 500.

[usage.md](usage.md) has the details and every `stutter.json` field.

## 1. Record once, locally

```bash
git clone https://github.com/Leo-Zh9/stutter && cd stutter
make pg build                        # project-local Postgres 16 and the stutter binary; needs Go 1.25+ and uv
```

To check the setup first, `make demo` runs the whole minipay benchmark. From a fresh clone it took 3 min 8 s on a 10-core Mac (2026-12-15).

Write a `stutter.json` for your service in your own repo, then record your workload through stutter's proxy. `{proxy}` is replaced with the proxy's address.

```bash
/path/to/stutter/bin/stutter record -config stutter.json -- ./your-workload --base-url {proxy}
```

The workload can be your API tests, a seed script or a curl loop. If what you want to check is a **Stripe webhook handler**, stutter ships a workload: 16 subscription events across five customers (trials, a failed renewal that recovers, cancel and resubscribe, an upgrade, a trial that ends unpaid), signed with your own pinned Stripe SDK:

```bash
/path/to/stutter/bin/stutter record -config stutter.json -- \
  node /path/to/stutter/targets/stripe/lifecycles.mjs \
    --sdk ./node_modules/stripe --url {proxy}/api/stripe/webhook \
    --secret whsec_test_only --api basil      # basil if you read current_period_* from items, acacia if from the subscription
```

Your database needs the rows those events refer to, such as a team or user with `stripe_customer_id` `cus_team1` to `cus_team5`. Put them in a `seed_file` (see [targets/saas-starter/fixtures.sql](../targets/saas-starter/fixtures.sql) for a five-line example).

Run the hunt once locally to see it pass or fail:

```bash
/path/to/stutter/bin/stutter hunt -config stutter.json
```

## 2. Commit three files

`stutter.json`, the trace it names, and the seed file if you have one.

## 3. Add the workflow

```yaml
# .github/workflows/stutter.yml
name: stutter
on: [push, pull_request]
jobs:
  hunt:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      # Install and build your service here, exactly as your other jobs do,
      # so that the start command in stutter.json works.
      - uses: Leo-Zh9/stutter@<commit sha>   # pin a commit from https://github.com/Leo-Zh9/stutter/commits/main
        with:
          config: stutter.json
```

The action sets up Go and uv, starts a throwaway PostgreSQL 16, builds stutter and runs `stutter hunt`. The job fails when a fault changed the final state.

| Input | Default | |
|---|---|---|
| `config` | required | your `stutter.json` |
| `working-directory` | `.` | where stutter runs |
| `out` | `stutter-hunt` | report directory |
| `args` | | extra flags, e.g. `-no-crash`, `-lanes 4`, `-env KEY=value` |
| `upload` | `true` | upload the report as an artifact |
| `artifact-name` | `stutter-hunt` | give each job its own if several hunt |

Output `exit-code`: `0` when nothing changed the final state, `1` when a finding was found and shrunk. Exit code `2` means stutter itself failed, for example because your service didn't start.

## 4. Read a failure

The report is in the job summary, and the `stutter-hunt` artifact has one folder per finding:

- `REPORT.md`: each finding, the minimal set of requests and faults that still breaks, and the rows that differ;
- `finding-N/repro.sh` with the request bodies: replays the failing order against any running copy of your service with curl and openssl. `./repro.sh clean` sends the same requests in the original order.

## How long it takes

Measured on stutter's own CI ([run](https://github.com/Leo-Zh9/stutter/actions/runs/49663882653), `ubuntu-latest`, 2026-12-15), against minipay, a small payments API in this repo, with a 74-request trace:

| Variant | Single faults run | Failing | `stutter` step | Whole job |
|---|---|---|---|---|
| correct | 242 | 0 | 32 s | 59 s |
| `BUG=webhook-stale-overwrite` | 242 | 5, each shrunk and verified | 65 s | 88 s |

Your time depends on the trace length and how fast your service starts, since every fault runs on a fresh database and a fresh process. The real apps in this repo, with 16-event Stripe traces and Node or Bun servers, took between 2 and 19 minutes per hunt on a 10-core laptop. Use `-no-crash` to skip crash points, or `-lanes` to run more replays at once.

The action is tested on `ubuntu-latest` only. That is the job in [.github/workflows/ci.yml](../.github/workflows/ci.yml), which uses the action the way another repo would: checked out into a subfolder and run from the workspace root.
