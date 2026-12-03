# FreedomClock

Local, single-user React + Node.js dashboard for estimating days to a chosen financial corpus. No trading endpoints. Demo works without a Zerodha account once dependencies are installed.

## Run

Requires Node.js 22.12+ and npm. From this directory:

```sh
npm install
npm run server
```

Open another terminal in the same directory:

```sh
npm run dev
```

Open http://127.0.0.1:5173 (use this exact host, not localhost). Demo mode is selected by default. Change target, annual return and monthly SIP using Apply settings. Settings and authentication are held in server memory and reset on restart.

## Connect Zerodha

1. Create a Personal Kite Connect app at https://developers.kite.trade/.
2. Set the redirect URL to `http://127.0.0.1:5173/api/callback` (Vite proxies it to Express). If the developer console rejects that URL, use a registered supported redirect and update the local routing accordingly.
3. Copy `.env.example` to `.env` (e.g. `cp .env.example .env` or `Copy-Item .env.example .env` in PowerShell). Fill in the API key and secret. Optional: specify your Zerodha user ID to restrict the account.
4. Restart the backend. Click Connect Zerodha in the dashboard and complete the broker's login. Never share API secrets or tokens. The token usually expires at 6 AM the next day (IST); reconnect manually. No credentials are exposed to React.

## Future ESP32 interface

`GET http://127.0.0.1:4000/api/freedom-clock?mode=kite` (use `mode=demo` for synthetic data). `PUT /api/settings` accepts JSON with `target`, `annualReturn`, `monthlySip`. Both dashboard and a future clock can use the same calculation and settings. The server binds to loopback by design. For hardware access, add a private authenticated HTTPS endpoint or VPN gateway; do not expose this prototype directly. It has no multi-user access controls or device authentication.

## Calculation and scope

The model uses effective monthly growth from the chosen annual return and end-of-month SIP contributions, with fractional-month growth between SIP dates. It estimates the earliest day a fixed nominal target is reached; a null estimate means the target cannot be reached with the assumptions. There is no guarantee, inflation, tax, fees or withdrawal model. A fixed corpus is not by itself proof of retirement readiness.

Kite mode retrieves `/portfolio/holdings` and values reported `quantity + t1_quantity` at `last_price`. This is an estimate of ordinary equity holdings, not total net worth; excludes funds, mutual funds, cash, positions, MTF liabilities, and other assets. Same-day sales/purchases may not be reflected accurately; reconcile with Kite before using for decisions. Prior-close comparison reprices the same reported quantities at their previous close, not yesterday's actual portfolio or realized P&L. Missing prices may make a snapshot unavailable. Holdings are cached for 5 min; a free Personal API is not a streaming quote feed. Demo data is synthetic. On API failure the UI shows an error rather than silently switching to demo or displaying stale data.

## Files

- `src/main.jsx` — React dashboard
- `src/style.css` — responsive dark dashboard styles
- `server/index.js` — local Express API, login and portfolio retrieval
- `server/clock.js` — calculation and portfolio aggregation
- `server/clock.test.js` — unit tests (`npm test`)
- `vite.config.js` — development proxy

Official docs: https://kite.trade/docs/connect/v3/user/ and https://kite.trade/docs/connect/v3/portfolio/.

Validation: seven calculation/aggregation unit tests pass; server syntax checked. Dependency installation, browser rendering and real Kite login were not tested in the creation environment.

## Portfolio analytics

Invested value is reported quantity (same ordinary-holdings scope as above) multiplied by Kite's average_price; current value uses last_price. Unrealised P&L is current minus invested, and return percentage is P&L divided by invested value, not CAGR or XIRR. Fees, realised gains, dividends and MTF liabilities are excluded. Zero/missing average price is treated as unknown; if any active holding has unknown cost, aggregate cost and return are unavailable instead of understated. The API retains portfolioValue and adds currentValue, investedValue, pnl, returnPct, sectorAllocation and per-holding fields. Sector classifications are a small illustrative static map, not official/live NSE metadata; unknown stocks are Unclassified. In Kite mode edit a sector in the holdings table and leave the input (or press Enter); the correction stays in browser localStorage, and the dashboard recalculates allocation by current value. Clear the input to restore the server default. Corrections do not change API sector fields or sync across devices. No third-party quote service receives your holdings.

Three additional calculation tests cover weighted returns, missing costs and empty holdings. Run npm test after pulling the update.

## Groww and combined mode (zero-paid-data design)

Append GROWW_API_KEY and GROWW_API_SECRET to your existing root .env, without replacing Kite credentials. Use the API key + secret (approval) type from Groww Cloud, not TOTP. Approve the key daily on https://groww.in/trade-api/api-keys and click Groww → Connect Groww. The backend computes SHA-256(secret + epoch seconds), exchanges the key at /v1/token/api/access, and fetches /v1/holdings/user with the resulting bearer token. It does not send credentials to React or call any order or paid quote endpoint. Groww may require a subscription or discontinue free holdings access; do not subscribe if you want zero recurring API fees. Use the fallback import instead.

For Groww current values, download the latest cash-market UDiFF final bhavcopy CSV ZIP from https://www.nseindia.com/all-reports (or BSE's equivalent), extract the CSV, and upload it under Closing prices CSV. Required columns: ISIN, ClsPric, TradDt (YYYY-MM-DD); PrvsClsgPric is optional. Upload a second exchange for missing ISINs from the same day. NSE prices take precedence across exchanges. A newer trading date replaces the old price map. No automatic download, paid quote or live data request is made. Use permitted personal data downloads and check usage terms. Groww values are end-of-day, not live. Combined mode requires both accounts (or a Groww import); sums separate broker holdings, including genuine shares held in both accounts. It mixes Kite snapshot prices with Groww close prices. It never silently omits missing holdings: current portfolio totals, returns, progress and countdown are null when any active holding has no matched price.

If free API access is unavailable, import a CSV prepared from your Groww holdings statement using the exact header below (one row per ISIN, net quantity and average cost; no credentials):

```csv
isin,trading_symbol,quantity,average_price
INE002A01018,RELIANCE,10,100
```

This example is synthetic. Groww's documented net quantity is used once (t1_quantity is not added again); reconcile settlement quantities with the broker. Manual import replaces Groww API holdings until reconnecting or restarting. All imports, sessions and settings remain in server memory, so repeat after restart. No actual portfolio data or secrets should be committed. Browser-only sector overrides work for both brokers. API modes: demo, kite, groww, combined. Groww authentication and imports use POST endpoints /api/groww/connect, /api/groww/prices and /api/groww/import. Real broker authentication and browser rendering require local testing. Mutual funds are not included.
