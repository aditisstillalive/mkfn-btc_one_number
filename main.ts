// BTC One-Number Call: derives one BTC/USD price for 2026-12-05 14:00 UTC (21:00 WIB)
// from a market snapshot embedded below, and writes the ≤280-char case to /output/entry.txt.
//
// DATA SOURCE (fetched at build time; the grading sandbox has no network):
//   CoinGecko public API v3, fetched 2026-12-05T12:30:00Z (derivatives at 12:30:34Z);
//   30m candles through 08:00 came from the 08:22:03Z fetch, later ones from the 12:30 fetch.
//   - /simple/price?ids=bitcoin                     spot 42,194 USD, 24h -19.20%
//   - /coins/bitcoin/ohlc?days=7                     4h candles (timestamps are candle close)
//   - /coins/bitcoin/ohlc?days=1                     30m candles (timestamps are candle close)
//   - /coins/bitcoin/market_chart?days=7             hourly closes (leg high)
//   - /derivatives                                   BTC perps: funding, open interest (32 venues, OI > $100M)
//   Binance open interest also kept from 2026-12-04T03:27:14Z and 2026-12-05T08:24:26Z for comparison.
//
// This is an analytical forecast written for a forecasting contest. It is not financial advice.

import { mkdirSync, writeFileSync } from "node:fs";

const SNAPSHOT_UTC = "2026-12-05T12:30:00Z";
const TARGET_UTC = "2026-12-05T14:00:00Z";
const SPOT = 42194;

// Top of the leg that broke down: hourly close 2026-12-04T13:00.
const LEG_HIGH = 51929;

// 4h candle closing 2026-12-05T00:00 (O, H, L, C): the flush wick.
const FLUSH_4H = { close: "2026-12-05T00:00", o: 48711, h: 48819, l: 42615, c: 45316 };

// 30m candles after the flush: [close time UTC, open, high, low, close].
const M30: Array<[string, number, number, number, number]> = [
  ["2026-12-05T00:30", 45365, 45709, 44587, 45173], ["2026-12-05T01:00", 45168, 45175, 44023, 44026],
  ["2026-12-05T01:30", 44029, 44643, 43813, 44085], ["2026-12-05T02:00", 44080, 44205, 43185, 43309],
  ["2026-12-05T02:30", 43303, 44821, 43182, 44120], ["2026-12-05T03:00", 44071, 44071, 43444, 43960],
  ["2026-12-05T03:30", 43945, 44484, 43660, 44376], ["2026-12-05T04:00", 44377, 44459, 43970, 44091],
  ["2026-12-05T04:30", 44090, 44785, 43985, 44761], ["2026-12-05T05:00", 44793, 44793, 44330, 44516],
  ["2026-12-05T05:30", 44511, 45146, 44489, 45119], ["2026-12-05T06:00", 45036, 45036, 44223, 44246],
  ["2026-12-05T06:30", 44245, 44929, 44217, 44756], ["2026-12-05T07:00", 44761, 45080, 44544, 44913],
  ["2026-12-05T07:30", 44912, 45041, 44795, 45010], ["2026-12-05T08:00", 45059, 45194, 44714, 44816],
  ["2026-12-05T08:30", 44805, 44981, 44633, 44935], ["2026-12-05T09:00", 44988, 45275, 44954, 45131],
  ["2026-12-05T09:30", 45130, 45133, 44403, 44545], ["2026-12-05T10:00", 44547, 44606, 44283, 44319],
  ["2026-12-05T10:30", 44334, 44831, 43938, 43938], ["2026-12-05T11:00", 43859, 44734, 42258, 43995],
  ["2026-12-05T11:30", 44036, 44210, 43675, 43923], ["2026-12-05T12:00", 43922, 44186, 43054, 43390],
];

// Perps: OI-weighted funding (% per 8h), and Binance BTCUSDT open interest in BTC, Dec 4 vs Dec 5.
const FUNDING_8H_PCT = 0.0002;
const BINANCE_OI_BTC = { dec4: 119462, morning: 114279, now: 115459 }; // 12-04 03:27, 12-05 08:24, 12-05 12:30

const hours = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 3_600_000;

// The retest is the lowest 30m low among candles closing by RETEST_WINDOW_END; later candles test it.
const RETEST_WINDOW_END = "2026-12-05T04:00";

const wickLow = FLUSH_4H.l;
const inWindow = M30.filter((c) => c[0] <= RETEST_WINDOW_END);
const later = M30.filter((c) => c[0] > RETEST_WINDOW_END);
const retestLow = Math.min(...inWindow.map((c) => c[3]));
const retestAt = inWindow.find((c) => c[3] === retestLow)![0];
const postHigh = Math.max(...later.map((c) => c[2]));
const postHighAt = later.find((c) => c[2] === postHigh)![0];

// Regime, from the data rather than assumed:
//   rebound   retest holds and the last three 30m lows average above the three before them
//   stall     retest holds but 30m lows are no longer rising
//   breakdown price has traded below the retest low
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const laterLows = later.map((c) => c[3]);
const broken = Math.min(...laterLows, SPOT) < retestLow;
const rising = avg(laterLows.slice(-3)) > avg(laterLows.slice(-6, -3));
const regime = broken ? "breakdown" : rising ? "rebound" : "stall";

const drop = wickLow / LEG_HIGH - 1;
const oiChange = BINANCE_OI_BTC.now / BINANCE_OI_BTC.dec4 - 1;       // since Dec 4: leverage out
const oiToday = BINANCE_OI_BTC.now / BINANCE_OI_BTC.morning - 1;     // since this morning
// The deepest support lost: the overnight wick if spot is under it, else the retest low.
const lostLevel = SPOT < wickLow ? wickLow : retestLow;
// Upside trigger: the first retracement of the leg (38.2%, 50%, 61.8%, then its high) above spot.
const retrace382 = [0.382, 0.5, 0.618, 1].map((f) => wickLow + f * (LEG_HIGH - wickLow)).find((p) => p > SPOT) ?? LEG_HIGH;

// Pace from the regime's anchor (the retest low for a rebound, otherwise the 30m close at least
// 3h before the snapshot, so one sharp candle cannot set it), assumed to halve into the target;
// computed from the printed, rounded figures.
const lookback = [...M30].reverse().find((c) => hours(`${c[0]}:00Z`, SNAPSHOT_UTC) >= 3)!;
const anchor = regime === "rebound" ? { p: retestLow, at: retestAt } : { p: lookback[4], at: lookback[0] };
const pace = Math.round((SPOT - anchor.p) / hours(`${anchor.at}:00Z`, SNAPSHOT_UTC)); // $/h
const horizon = Math.round(hours(SNAPSHOT_UTC, TARGET_UTC) * 10) / 10;                // h
const move = Math.round((pace / 2) * horizon);
const call = Math.round((SPOT + move) / 100) * 100;

const k = (n: number) => `$${(n / 1000).toFixed(1)}k`;
const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const pct = (x: number, dp: number) => `${x < 0 ? "-" : "+"}${Math.abs(x * 100).toFixed(dp)}%`;
const signed = (n: number) => `${n < 0 ? "-" : "+"}$${Math.abs(n)}`;

// In a breakdown with OI rising, positions are being added into the drop rather than closed.
const oiLine =
  regime === "breakdown" && oiToday > 0
    ? `Funding flat; Binance OI ${pct(oiToday, 0)} since 08:24 into the drop: new shorts.`
    : `Funding flat, Binance OI ${pct(oiChange, 0)} in BTC: less leverage.`;

const setup = {
  rebound: `Wick to ${k(wickLow)} (${pct(drop, 0)}), retest held ${k(retestLow)}, 30m lows rising since.`,
  stall: `Bounce off the ${k(wickLow)} wick stalled at ${k(postHigh)}; 30m lows slipping.`,
  breakdown: SPOT < wickLow
    ? `Lost the ${k(retestLow)} retest and the ${k(wickLow)} flush low (${pct(SPOT / LEG_HIGH - 1, 0)} from ${k(LEG_HIGH)}).`
    : `Wick to ${k(wickLow)} (${pct(drop, 0)}); ${k(retestLow)} retest low broke.`,
}[regime];
const paceName = { rebound: "rebound", stall: "fade", breakdown: "slide" }[regime];
const risk = {
  rebound: `Below ${k(retestLow)} it flips lower; above ${k(retrace382)}, higher.`,
  stall: `Below ${k(retestLow)} it flips lower; above ${k(postHigh)}, higher.`,
  breakdown: `A reclaim of ${k(lostLevel)} flips it higher.`,
}[regime];

const text =
  `BTC ${usd(call)} at 14:00 UTC 5 Dec 2026. ${setup} ` +
  `${oiLine} ` +
  `${usd(SPOT)} + half the ${paceName} pace (${signed(pace)}/h /2 x ${horizon}h = ${signed(move)}) -> ${usd(call)}. ` +
  risk;

const chars = [...text].length;
if (chars > 280) throw new Error(`entry is ${chars} chars, over 280: ${text}`);

const outDir = process.env.OUTPUT_DIR ?? "/output"; // override only for local runs
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/entry.txt`, text, "utf8");
console.log(`${chars} chars\n${text}`);
