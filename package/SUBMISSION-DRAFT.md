# Submission draft — growic Prediction Markets Hackathon (AI Trading)
Status: DRAFT ONLY. Not registered, not submitted. Awaiting Lyso tap.
Event: 22–24 Feb 2027 online, code freeze 24 Feb 17:00 ET, finalists demo
25 Feb NYC Summit (video if unable to travel, per aggregator — verify on
official page at registration). Free, solo/teams ≤4, IP stays with builder.
Up to $100,000 funding for standout teams (funding, not guaranteed prize).
Official: https://www.growic.com/hackathon

## Project name
OddsPulse — Beat the agent

## One-liner
Swipe-duel a transparent AI trading agent on real Polymarket odds; every
forecast, gate, stake and pass is cited and hash-chained.

## Links (fill at submit)
- Live demo: https://agungvg.github.io/oddspulse/
- Repo: https://github.com/agungvg/oddspulse
- Demo video: assets/demo.mp4 (26s)

## Description
OddsPulse is a consumer-first AI trading agent for prediction markets. Players
swipe YES/NO on 10 real Polymarket markets in guest mode; after each call the
agent reveals its forecast with cited adjustments (damped momentum,
favorite–longshot correction), its edge after costs, and the paper stake its
risk rules allow (quarter-Kelly, 2% cap, spread/liquidity/price-band gates,
kill switch, −5% daily stop) — or why it passes. Every decision is SHA-256
hash-chained into a public receipt log. Paper only: no wallet, no custody.

Honest evidence: walk-forward backtest on real 6h Polymarket history
(22 markets, 14 trades) = −4.33% ROI, beating always-YES (−12.15%), losing to
always-favorite (−2.73%), Brier worse than market. Full sensitivity grid and
limits published in-repo. No proven edge claimed; funding would buy signal
research (news + cross-venue) measured in public against the market.

## Tech
Vanilla JS static site, pure tested agent core (node --test, 9 tests),
Polymarket Gamma + Data API v2 public read-only data, Python backtest/video
scripts. MIT.

## Checklist before submit (Lyso tap required)
- [ ] Register on official growic page (rolling review)
- [ ] Confirm NYC demo / video option + funding terms
- [ ] Re-fetch snapshot, re-run backtest + tests, update numbers
- [ ] Ship something new during build week (judges score week-of work)
- [ ] Submit before 24 Feb 2027 17:00 ET code freeze
