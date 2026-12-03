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
