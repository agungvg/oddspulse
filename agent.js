/* OddsPulse agent core — pure, dependency-free, shared by browser + node tests.
   Paper trading only. No keys, no order placement, no custody. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.OddsPulse = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

  const DEFAULTS = {
    momentumWeight: 0.25,      // underreaction: follow 1d move, damped
    momentumCap: 0.04,
    favoriteBias: 0.03,        // favorite-longshot correction, small
    minEdge: 0.025,            // after costs, else PASS
    cost: 0.01,                // assumed round-trip spread/slippage (probability pts)
    maxSpread: 0.03,
    minLiquidity: 10000,
    kellyFraction: 0.25,       // quarter-Kelly
    maxBankrollPct: 0.02,      // hard cap per trade
    maxOpen: 10,
    dailyLossLimitPct: 0.05,
  };

  /* Transparent forecast: every adjustment is returned as a cited reason. */
  function forecast(m, cfg) {
    cfg = Object.assign({}, DEFAULTS, cfg || {});
    const price = clamp(Number(m.price), 0.001, 0.999);
    const reasons = [{ label: "market price", value: price }];
    let adj = 0;
    const day = Number(m.oneDayPriceChange || 0);
    const mom = clamp(cfg.momentumWeight * day, -cfg.momentumCap, cfg.momentumCap);
    if (mom !== 0) { adj += mom; reasons.push({ label: "1d momentum (damped x" + cfg.momentumWeight + ")", value: mom }); }
    const fav = cfg.favoriteBias * (price - 0.5);
    adj += fav; reasons.push({ label: "favorite-longshot correction", value: fav });
    const p = clamp(price + adj, 0.005, 0.995);
    return { price, forecast: p, adjustment: adj, reasons };
  }

  function kelly(forecastP, price) {
    if (price <= 0 || price >= 1) return 0;
    const b = (1 - price) / price;
    return (b * forecastP - (1 - forecastP)) / b;
  }

  /* Decide YES / NO / PASS with sizing. bankroll in paper dollars. */
  function decide(m, bankroll, cfg) {
    cfg = Object.assign({}, DEFAULTS, cfg || {});
    const f = forecast(m, cfg);
    const spread = m.spread == null ? null : Number(m.spread);
    const liq = Number(m.liquidity || 0);
    const gates = [];
    if (spread != null && spread > cfg.maxSpread) gates.push("spread " + spread.toFixed(3) + " > " + cfg.maxSpread);
    if (liq < cfg.minLiquidity) gates.push("liquidity $" + Math.round(liq) + " < $" + cfg.minLiquidity);
    if (f.price < 0.03 || f.price > 0.97) gates.push("price outside 0.03-0.97 band");
    // Edge on the side the forecast favors, net of assumed cost.
    const side = f.forecast >= f.price ? "YES" : "NO";
    const sidePrice = side === "YES" ? f.price : 1 - f.price;
    const sideForecast = side === "YES" ? f.forecast : 1 - f.forecast;
    const edge = sideForecast - sidePrice - cfg.cost;
    if (edge < cfg.minEdge) gates.push("edge " + (edge * 100).toFixed(1) + "pts < " + cfg.minEdge * 100 + "pts after cost");
    const k = kelly(sideForecast, sidePrice);
    const stakePct = clamp(cfg.kellyFraction * k, 0, cfg.maxBankrollPct);
    const action = gates.length ? "PASS" : side;
    return {
      action, side, price: f.price, forecast: f.forecast, edge,
      kelly: k, stakePct: action === "PASS" ? 0 : stakePct,
      stake: action === "PASS" ? 0 : Math.round(bankroll * stakePct * 100) / 100,
      reasons: f.reasons, gates,
      outcomeLabel: side === "YES" ? (m.outcomes ? m.outcomes[0] : "Yes") : (m.outcomes ? m.outcomes[1] : "No"),
    };
  }

  /* Portfolio risk gate. state: {open, dayPnl, bankroll, killed} */
  function riskCheck(state, cfg) {
    cfg = Object.assign({}, DEFAULTS, cfg || {});
    if (state.killed) return { ok: false, reason: "kill switch on" };
    if (state.open >= cfg.maxOpen) return { ok: false, reason: "max open positions (" + cfg.maxOpen + ")" };
    if (state.dayPnl <= -cfg.dailyLossLimitPct * state.bankroll)
      return { ok: false, reason: "daily loss limit hit" };
    return { ok: true, reason: "within limits" };
  }

  /* Canonical receipt string; caller hashes it (SHA-256) and chains prevHash. */
  function receiptPayload(prevHash, r) {
    return [prevHash || "GENESIS", r.ts, r.slug, r.action, r.price, r.forecast, r.stake]
      .map((x) => String(x)).join("|");
  }

  /* Brier score of forecasts vs outcomes (0/1). Lower is better; 0.25 = coin flip at 50%. */
  function brier(pairs) {
    if (!pairs.length) return null;
    return pairs.reduce((s, [p, y]) => s + (p - y) * (p - y), 0) / pairs.length;
  }

  return { DEFAULTS, clamp, forecast, kelly, decide, riskCheck, receiptPayload, brier };
});
