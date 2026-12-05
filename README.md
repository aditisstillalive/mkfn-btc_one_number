# mkfn-btc_one_number

[![bounty](https://make.fun/badge/u-azazex-bitcoin-price-call-one-number-one-case-95e06b78.svg)](https://make.fun/bounty/u-azazex-bitcoin-price-call-one-number-one-case-95e06b78)
[![rank](https://make.fun/badge/u-azazex-bitcoin-price-call-one-number-one-case-95e06b78/aditisstillalive/mkfn-btc_one_number/rank.svg)](https://make.fun/bounty/u-azazex-bitcoin-price-call-one-number-one-case-95e06b78)
[![reward](https://make.fun/badge/u-azazex-bitcoin-price-call-one-number-one-case-95e06b78/aditisstillalive/mkfn-btc_one_number/reward.svg)](https://make.fun/bounty/u-azazex-bitcoin-price-call-one-number-one-case-95e06b78)

Entry for the make.fun bounty **Bitcoin Price Call: One Number, One Case**: one BTC/USD price for
21:00 WIB (14:00 UTC) on 5 December 2026, with its case, in at most 280 characters.

`main.ts` holds a market snapshot fetched from the CoinGecko public API on 2026-12-05, hours before
the target (exact timestamps in its header). It reads the regime from the data (rebound, stall or
breakdown around the post-flush retest low), derives the call from it, and writes the text to
`/output/entry.txt`. The grading sandbox has no network, so the data is embedded.

```sh
OUTPUT_DIR=./out node main.ts   # Node 22.18+; defaults to /output
```

A forecast written for a forecasting contest. Not financial advice.

MIT licensed.
