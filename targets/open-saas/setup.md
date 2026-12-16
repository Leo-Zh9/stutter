# open-saas setup

- **Code:** `git clone --depth 1 --branch wasp-v0.26-template https://github.com/wasp-lang/open-saas.git .targets/open-saas` (`5bcfcd9`, 2026-10-26). This is the template `wasp new -t saas` gives users of the released Wasp 0.26.2. `main` needs Wasp `^0.27.0`, which isn't released yet.
- **Wasp:** `@wasp.sh/wasp-cli@0.26.2` and `@wasp.sh/wasp-cli-darwin-arm64-unknown@0.26.2` from npm, installed into `.targets/wasp-cli` with `--ignore-scripts`. The package's own scripts only write a marker file and send install telemetry. Runs use `WASP_TELEMETRY_DISABLE=1`.
- **Node:** Wasp 0.26.2 requires Node 24.22.1 or newer. `node-v24.22.1-darwin-arm64.tar.gz` from nodejs.org, checked against the release's `SHASUMS256.txt`, unpacked into `.targets/`.
- **One config change:** `src/server/emailSender.wasp.ts` `provider: "Dummy"` → `"SMTP"`, because `wasp build` refuses the Dummy sender for production. No payment code changed. A local SMTP sink ([smtp-sink.py](smtp-sink.py), Python 3.9 `smtpd`) takes the one email the Stripe handler sends, on `cancel_at_period_end`. The stock `python -m smtpd` looks up the host's full name on every connection, which took 5 s here and pushed that request past stutter's 10 s client timeout. The sink skips the lookup.
- **Build:** in `template/app`: `wasp install`, `wasp build`, then `npm run bundle` in `.wasp/out/server`.
- **Database:** each run's template is created with `prisma db push` from the built `schema.prisma`, since the build output has no migrations folder. Then `fixtures.sql` is loaded: five users who have a Stripe customer id.
- **Env:** every integration the app validates at startup gets an offline dummy value (see `stutter.json`). Plan ids map the workload's prices: Hobby `price_prod_basic`, Pro `price_prod_plus`, Credits 10 `price_credits_10`.
- **Workload:** the frozen 16-event Stripe lifecycle workload (`targets/stripe/lifecycles.mjs`, sha256 checked), then 3 `invoice.paid` credit purchases from `invoices.mjs`. All 19 deliveries got 204 when recorded.
- **Offline:** the released template's Stripe handler reads everything from the event payload and makes no Stripe API call.
