# AeroPredict AI — sAERO research prototype (v2)

This is a standalone, mobile-responsive Turkish site built to replace **obsolete veAERO weekly voting** advice with a read-only sAERO research calculator after Aero's October 2026 migration.

## Run

```bash
python3 -m http.server 8798 --directory site
```

Then open `http://127.0.0.1:8798/`.

All files are static (`index.html`, `styles.css`, `math.js`, `app.js`, `config.js`). No secret, wallet or build step is needed.

## Features

- Default **10,000 AERO**, four-year remaining term. Perpetual or six-month to four-year duration choices.
- **35.01% maximum per pool**, hard-enforced as 3,501 basis points, with exactly 100% allocation.
- 3–5 candidate pools, network selection, pool search, dilution-aware payout scenario with separate fees/incentives.
- 47-hour *illustrative* result from the last observed daily rates (96-hour source window), **not** a future yield guarantee or executable instruction.
- Pulls independently collected public data from [`araxis33/aero-vote-radar` MIT-licensed data](https://github.com/araxis33/aero-vote-radar), with attribution and provider timestamp. No service endorsement. Live source is third-party, can stop working or change its schema.
- Filters zero-weight, very small (<1,000 units), very low revenue (<$10/day), and partial-data pools from optimization. Displays all valid pool rows in discovery table with tags.
- Optimizes within 14 candidate pools (picked by illustrative equal-split result), using continuous concave water-filling plus 0.01% quantization, exhaustively evaluating subsets up to the selected 3–5 pool count. This is **not** a globally optimal solution among all markets.
- If remote fetch fails, no fake live results are shown. Optional demo button loads explicitly labeled fictional data.
- Donation address remains intentionally **unset** pending a real public receiving address; never fabricate one.
- P9 historical research preserved as a separate archive. No legacy code or hourly automation modified.

## Math

Allocation power = `stake * remainingMonths / 48` (or `stake` for perpetual). This is an approximation for an assumed stake; token conversion, wallet-level migration and exact onchain balances are **not checked**.

For pool `i`, allocation `x_i` in power units, existing pool power `W_i`, observed fees `F_i` and incentives `I_i` USD/day:

`estimated 47h share_i = (F_i + I_i) * 47/24 * x_i/(W_i+x_i)`.

A fixed cap of `x_i <= stakePower * 0.3501` applies to every pool, and all chosen shares sum to exactly one.

This model cannot verify current gauge caps, claimability, net fees, bridge costs, unpredictable incentives or future revenue. **Not financial advice** and not a current APR claim.

## Tests

`node tests/math.test.cjs`

`node --check site/math.js && node --check site/app.js`

Browser tests can be run against a local HTTP server with mocked feed responses to avoid depending on the public provider.

## Donation

When the owner supplies an **explicit public receiving wallet address and network**, set `donationAddress` in `site/config.js` and verify the full string and receiving chain before publishing. The site will enable copy-only functionality. No wallet connect or transaction code.

## Deployment

This prototype is **not auto-published** to aeropredict.app. The existing domain used a separate ChatGPT Sites deployment (see `research/p11_epoch_950/studio_runs/hosted_20261022/site-publication.json` in the source repository). Review and run tests before deploying this replacement through the hosting provider after confirming control of the domain.

For deployment, serve the contents of `site/` as a static site over HTTPS. Browser access to the third-party GitHub raw data endpoint must be available and permitted by CSP.
