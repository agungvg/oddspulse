# OddsPulse — pitch (growic AI Trading track)

**Hook:** Beat the agent. A 60-second swipe duel against a transparent AI
trading agent on real Polymarket odds — then audit every decision it made.

**Problem.** Prediction-market AI agents are black boxes asking for custody.
Users can't tell skill from luck, and backtests are cherry-picked.

**What we built.** Consumer duel first (guest, no wallet, playable in 10s),
agent second: cited forecast adjustments, edge/spread/liquidity gates,
quarter-Kelly capped at 2%, kill switch, SHA-256 receipt chain for every
decision including passes. Paper only by design.

**Evidence, honestly.** Real snapshot (24 markets, 2026-12-26) + walk-forward
backtest on real 6h history (22 markets): agent −4.33% ROI on 14 trades,
beats always-YES (−12.15%), loses to always-favorite (−2.73%), Brier worse
than the raw market. Sensitivity grid all shown. We claim **no proven edge** —
that honesty is the product's trust layer, and the scoreboard is already live.

**What funding buys.** Signal research with public measurement: news/event
features and cross-venue (Polymarket vs Kalshi) discrepancy signals, each
pre-registered in the receipt chain and scored vs the market (Brier + PnL
after costs) before any real-money step. Milestones: (1) cross-venue feed +
discrepancy backtest, (2) news-feature forecast v2 with ablation, (3) public
leaderboard/duel seasons for distribution, (4) only then a custody/compliance
review for real execution.

**Why now / fit.** growic AI Trading track asks for agents that research,
forecast and trade with real risk controls. OddsPulse is that agent with the
risk controls and receipts as the headline, wrapped in a game people actually
play. Solo builder, IP retained, demo live.
