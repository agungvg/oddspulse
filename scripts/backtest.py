#!/usr/bin/env python3
"""Honest walk-forward backtest on REAL Polymarket 6h price history.

Rule (pre-declared, mirrors agent.js momentum leg; history has no
spread/liquidity, so those live gates are NOT simulated):
  forecast_t = clamp(p_t + clamp(0.25*(p_t - p_{t-1d}), -0.04, 0.04)
                     + 0.03*(p_t - 0.5))
  Trade the favored side if edge after 1pt cost >= 2.5pts and 0.03<p<0.97.
  Fixed $200 paper stake (2% of $10k), hold 7 days, exit mark-to-market.
  Round-trip cost 1.5% of stake. Non-overlapping per market.
Baselines on the same entries: always-YES, always-favorite.
Limits (printed in output): active markets only = survivorship bias;
mark-to-market exit, not resolution; no order-book depth/slippage beyond
the flat cost; past performance does not predict future results.
"""
import json, pathlib, statistics

ROOT = pathlib.Path(__file__).resolve().parent.parent
STAKE, COST_PCT, HOLD_D, LOOKBACK_D = 200.0, 0.015, 7, 1
STEP = 4  # points per day at 6h buckets

def clamp(x, lo, hi): return min(hi, max(lo, x))

def simulate(hist, min_edge=0.025, hold_d=7, mom_w=0.25):
    """Return (trades, base_yes, base_fav, brier_pairs, market_brier)."""
    trades, base_yes, base_fav, brier_pairs, market_brier = [], [], [], [], []
    for slug, s in hist["series"].items():
        pts = s["points"]; prices = [p for _, p in pts]
        i = STEP * LOOKBACK_D
        while i + STEP * hold_d < len(prices):
            p, p_prev, p_exit = prices[i], prices[i - STEP], prices[i + STEP * hold_d]
            fc = clamp(p + clamp(mom_w * (p - p_prev), -0.04, 0.04) + 0.03 * (p - 0.5), 0.005, 0.995)
            brier_pairs.append((fc, p_exit)); market_brier.append((p, p_exit))
            side_yes = fc >= p
            side_price = p if side_yes else 1 - p
            side_fc = fc if side_yes else 1 - fc
            if side_fc - side_price - 0.01 >= min_edge and 0.03 < p < 0.97:
                exit_price = p_exit if side_yes else 1 - p_exit
                pnl = STAKE / side_price * exit_price - STAKE - COST_PCT * STAKE
                trades.append({"slug": slug, "t": pts[i][0], "side": "YES" if side_yes else "NO",
                               "entry": round(side_price, 4), "exit": round(exit_price, 4),
                               "forecast": round(fc, 4), "pnl": round(pnl, 2)})
                base_yes.append(STAKE / p * p_exit - STAKE - COST_PCT * STAKE)
                fav_price, fav_exit = (p, p_exit) if p >= 0.5 else (1 - p, 1 - p_exit)
                base_fav.append(STAKE / fav_price * fav_exit - STAKE - COST_PCT * STAKE)
                i += STEP * hold_d
            else:
                i += STEP
    trades.sort(key=lambda x: x["t"])
    return trades, base_yes, base_fav, brier_pairs, market_brier

def run():
    hist = json.loads((ROOT / "data/history.json").read_text())
    trades, base_yes, base_fav, brier_pairs, market_brier = simulate(hist)
    def stats(pnls):
        if not pnls: return {}
        cum, peak, maxdd = 0.0, 0.0, 0.0
        for x in pnls:
            cum += x; peak = max(peak, cum); maxdd = min(maxdd, cum - peak)
        return {"trades": len(pnls), "pnl": round(sum(pnls), 2),
                "roi_on_deployed_pct": round(100 * sum(pnls) / (STAKE * len(pnls)), 2),
                "hit_rate_pct": round(100 * sum(1 for x in pnls if x > 0) / len(pnls), 1),
                "avg_pnl": round(statistics.mean(pnls), 2),
                "median_pnl": round(statistics.median(pnls), 2),
                "max_drawdown": round(maxdd, 2),
                "best": round(max(pnls), 2), "worst": round(min(pnls), 2)}
    curve, cum = [], 0.0
    for t in trades:
        cum += t["pnl"]; curve.append([t["t"], round(cum, 2)])
    out = {
        "generated_from": hist["source"], "fetchedAt": hist["fetchedAt"],
        "markets": len(hist["series"]),
        "params": {"stake": STAKE, "cost_pct": COST_PCT, "hold_days": HOLD_D,
                   "momentum_weight": 0.25, "min_edge_pts": 2.5},
        "agent": stats([t["pnl"] for t in trades]),
        "baseline_always_yes": stats(base_yes),
        "baseline_always_favorite": stats(base_fav),
        "brier_agent_vs_7d_price": round(statistics.mean([(f - y) ** 2 for f, y in brier_pairs]), 4) if brier_pairs else None,
        "brier_market_vs_7d_price": round(statistics.mean([(f - y) ** 2 for f, y in market_brier]), 4) if market_brier else None,
        "forecast_samples": len(brier_pairs),
        "equity_curve": curve,
        "sample_trades": trades[:12],
        "sensitivity_all_shown": [
            {"min_edge_pts": me * 100, "hold_days": hd,
             "trades": len(simulate(hist, me, hd)[0]),
             "pnl": round(sum(t["pnl"] for t in simulate(hist, me, hd)[0]), 2)}
            for me in (0.015, 0.025, 0.035) for hd in (3, 7, 14)],
        "limits": ["Active markets only (survivorship bias)",
                   "7-day mark-to-market exit, not resolution",
                   "Flat 1.5% cost; no order-book depth simulation",
                   "Spread/liquidity live gates not in history, not simulated",
                   "Past performance does not predict future results"],
    }
    (ROOT / "data/backtest.json").write_text(json.dumps(out, indent=1))
    print(json.dumps({k: out[k] for k in ("markets", "agent", "baseline_always_yes",
          "baseline_always_favorite", "brier_agent_vs_7d_price",
          "brier_market_vs_7d_price", "forecast_samples")}, indent=1))

if __name__ == "__main__":
    run()
