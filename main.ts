// BTC One-Number Call: derives one BTC/USD price for 2026-12-05 14:00 UTC (21:00 WIB)
// from a market snapshot embedded below, and writes the ≤280-char case to /output/entry.txt.
//
// DATA SOURCE (fetched at build time; the grading sandbox has no network):
//   CoinGecko public API v3, fetched 2026-12-04T03:27:14Z
//   - /simple/price?ids=bitcoin                       spot 52,372 USD, 24h -11.68%
//   - /coins/bitcoin/market_chart?days=7               hourly closes (crash window below)
//   - /coins/bitcoin/market_chart?days=90&interval=daily
//   - /derivatives                                     BTC perpetual funding (34 venues, OI > $100M)
//
// This is an analytical forecast written for a forecasting contest. It is not financial advice.

import { mkdirSync, writeFileSync } from "node:fs";

const SNAPSHOT_UTC = "2026-12-04T03:27:14Z";
const TARGET_UTC = "2026-12-05T14:00:00Z";

// Hourly closes (UTC) from the last pre-crash hour through the snapshot.
const HOURLY: Array<[string, number]> = [
  ["2026-12-03T04:00", 59309], ["2026-12-03T05:00", 58640], ["2026-12-03T06:00", 56814],
  ["2026-12-03T07:00", 56959], ["2026-12-03T08:00", 56088], ["2026-12-03T09:00", 55852],
  ["2026-12-03T10:00", 52859], ["2026-12-03T11:00", 52827], ["2026-12-03T12:00", 52441],
  ["2026-12-03T13:00", 51289], ["2026-12-03T14:00", 52451], ["2026-12-03T15:00", 52766],
  ["2026-12-03T16:00", 54528], ["2026-12-03T17:00", 54033], ["2026-12-03T18:00", 52791],
  ["2026-12-03T19:00", 51802], ["2026-12-03T20:00", 51339], ["2026-12-03T21:00", 52509],
  ["2026-12-03T22:00", 53677], ["2026-12-03T23:00", 53662], ["2026-12-04T00:00", 52886],
  ["2026-12-04T01:00", 52810], ["2026-12-04T02:00", 52518], ["2026-12-04T03:00", 51953],
  ["2026-12-04T03:25", 52393],
];

// Daily closes framing the 90-day trend, and the support that held for 12 days before breaking.
const DAILY_90D_START = { date: "2026-09-06", close: 79822 };
const DAILY_90D_DAYS = 89;
const FLOOR_NOV21_DEC2 = 59000;

// OI-weighted funding rate across BTC perpetuals, % per 8h.
const FUNDING_8H_PCT = 0.0064;

const spot = HOURLY[HOURLY.length - 1][1];
// Post-crash range: the capitulation low, then the best bounce made after that low.
const prices = HOURLY.map(([, p]) => p);
const low = Math.min(...prices);
const lowAt = prices.indexOf(low);
const bounceHigh = Math.max(...prices.slice(lowAt + 1));
const retest = Math.min(...prices.slice(prices.indexOf(bounceHigh) + 1)); // second test of the low
const mid = (low + bounceHigh) / 2;

const dailyDrift = Math.log(spot / DAILY_90D_START.close) / DAILY_90D_DAYS;
const horizonDays = (Date.parse(TARGET_UTC) - Date.parse(SNAPSHOT_UTC)) / 86_400_000;
// Compute from the rounded figures the text prints, so a reader can redo the arithmetic exactly.
const midShown = Math.round(mid / 100) * 100;                 // 52,900
const driftShown = Math.round(dailyDrift * 10_000) / 10_000;  // -0.0047 /day
const daysShown = Math.round(horizonDays * 100) / 100;        // 1.44 d
const driftUsd = Math.round(midShown * driftShown * daysShown); // -358
const call = Math.round((midShown + driftUsd) / 100) * 100;

const k = (n: number) => `$${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
const pct = (x: number, dp: number) => `${x < 0 ? "-" : "+"}${Math.abs(x * 100).toFixed(dp)}%`;
const crashMove = low / FLOOR_NOV21_DEC2 - 1; // measured from the floor the text names
const usd = (n: number) => `${n < 0 ? "-" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
if (Math.abs(retest - low) / low > 0.005) throw new Error("no double bottom in snapshot; case text no longer fits data");

const text =
  `BTC ${usd(call)} at 14:00 UTC 5 Dec 2026. ` +
  `Dec 3 lost the ${k(FLOOR_NOV21_DEC2)} floor: ${pct(crashMove, 0)} to ${k(low)}, hit twice; bounce capped ${k(bounceHigh)}. ` +
  `Range mid ${k(midShown)} + 90d trend (${pct(driftShown, 2)}/day x ${daysShown}d = ${usd(driftUsd)}) -> ${usd(call)}. ` +
  `Funding +${FUNDING_8H_PCT.toFixed(2)}%/8h: no squeeze fuel. ` +
  `Below ${k(low)} the call flips lower; above ${k(bounceHigh)}, higher.`;

const chars = [...text].length;
if (chars > 280) throw new Error(`entry is ${chars} chars, over 280`);

const outDir = process.env.OUTPUT_DIR ?? "/output"; // override only for local runs
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/entry.txt`, text, "utf8");
console.log(`${chars} chars\n${text}`);
