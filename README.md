# OddsPulse — Beat the agent

![logo](assets/logo.png)

Swipe-duel a transparent AI trading agent on **real Polymarket odds**. You call
YES/NO on 10 cards; the agent then shows its forecast, every reason behind it,
the paper stake its risk rules allow — or why it passes. Guest mode, no wallet,
no real money.

Built for the **growic Prediction Markets Hackathon** (22–24 Feb 2027, online),
AI Trading track. Up to $100,000 funding for standout teams (funding, not a
guaranteed prize).

![screenshot](assets/screenshot.png)

## Play / run

Static site, no build step:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
node --test tests/agent.test.js
python3 scripts/fetch_snapshot.py   # refresh real snapshot + history
python3 scripts/backtest.py         # recompute honest backtest
python3 scripts/make_video.py       # re-render assets/demo.mp4
```

The UI fetches live odds from Polymarket's public Gamma API
(`gamma-api.polymarket.com/markets/keyset`, read-only, CORS-open) and falls back
to the committed snapshot in `data/markets.json` (fetched 2026-12-26, 24 markets).

## The agent (`agent.js`, pure + unit-tested)

- **Forecast** = market price + damped 1-day momentum (×0.25, capped ±4pts,
  underreaction bet) + small favorite–longshot correction. Every adjustment is
  returned as a cited reason and printed on the card.
- **Gate**: trade only if edge ≥ 2.5pts after assumed cost, spread ≤ 3pts,
  liquidity ≥ $10k, price inside 3–97%. Otherwise PASS — passing is the main move.
- **Size**: quarter-Kelly, hard cap 2% of bankroll/trade, max 10 open,
  −5% daily loss stop, kill switch.
- **Receipts**: every decision SHA-256 hash-chained to the previous one
  (pre-committed, tamper-evident), shown in the UI.
- **Paper only.** No keys, no order placement, no custody. Real execution is a
  custody/compliance decision, not a demo feature.

## Honest backtest (real data, limits printed)

Walk-forward on real 6h Polymarket price history (Data API v2), 22 markets,
$200 fixed paper stake, 7-day mark-to-market hold, 1.5% round-trip cost,
non-overlapping. Full output: `data/backtest.json`.

| Rule | Trades | PnL | ROI on deployed |
|---|---|---|---|
| Agent rule | 14 | **−$121.15** | **−4.33%** |
| Always YES (same entries) | 14 | −$340.34 | −12.15% |
| Always favorite (same entries) | 14 | −$76.36 | −2.73% |

Brier vs 7-day-ahead price: agent 0.0033 vs raw market 0.0030 (1,686 samples) —
the market forecast better. Sensitivity grid (9 combos, all shown in
`data/backtest.json`): mostly negative on tiny samples.

**Conclusion we print on the homepage: no proven edge yet.** Limits: active
markets only (survivorship bias), mark-to-market not resolution, flat cost with
no order-book depth, live spread/liquidity gates not in history. Past
performance does not predict future results. The product today is the
consumer duel + transparent risk/receipt layer; funding buys signal research
(news, cross-venue Polymarket-vs-Kalshi discrepancies) measured against the
market in public, with the same honest scoreboard.

## Layout

- `index.html` / `style.css` / `app.js` — playable duel, agent console, backtest
- `agent.js` — forecast/gate/Kelly/risk/receipt core (browser + node)
- `tests/agent.test.js` — 9 tests
- `scripts/` — snapshot fetch, backtest, demo video render
- `data/` — real snapshot, price history, backtest results
- `assets/` — logo (SVG/PNG), screenshot, 26s demo video
- `package/` — pitch, submission draft, demo script

MIT licensed. Not financial advice.
