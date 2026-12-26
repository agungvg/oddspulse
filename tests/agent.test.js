const test = require("node:test");
const assert = require("node:assert");
const A = require("../agent.js");

test("forecast: momentum damped and capped, reasons cited", () => {
  const f = A.forecast({ price: 0.5, oneDayPriceChange: 0.4 });
  assert.ok(f.forecast <= 0.5 + 0.04 + 0.001);
  assert.ok(f.reasons.length >= 2);
});
test("forecast: favorite-longshot pushes favorite up, longshot down", () => {
  assert.ok(A.forecast({ price: 0.9 }).forecast > 0.9);
  assert.ok(A.forecast({ price: 0.1 }).forecast < 0.1);
});
test("kelly: positive only when forecast beats price", () => {
  assert.ok(A.kelly(0.6, 0.5) > 0);
  assert.ok(A.kelly(0.4, 0.5) < 0);
  assert.strictEqual(A.kelly(0.5, 0.5), 0);
});
test("decide: PASS on thin edge, wide spread, thin liquidity, extreme price", () => {
  assert.strictEqual(A.decide({ price: 0.5, spread: 0.01, liquidity: 1e6 }, 10000).action, "PASS");
  assert.strictEqual(A.decide({ price: 0.5, oneDayPriceChange: 0.2, spread: 0.09, liquidity: 1e6 }, 10000).action, "PASS");
  assert.strictEqual(A.decide({ price: 0.5, oneDayPriceChange: 0.2, spread: 0.01, liquidity: 100 }, 10000).action, "PASS");
  assert.strictEqual(A.decide({ price: 0.99, oneDayPriceChange: 0.2, spread: 0.01, liquidity: 1e6 }, 10000).action, "PASS");
});
test("decide: strong momentum trades, stake capped at 2% bankroll", () => {
  const d = A.decide({ price: 0.5, oneDayPriceChange: 0.2, spread: 0.01, liquidity: 1e6, outcomes: ["Yes", "No"] }, 10000);
  assert.strictEqual(d.action, "YES");
  assert.ok(d.stake > 0 && d.stake <= 200);
});
test("decide: falling market can trade NO side", () => {
  const d = A.decide({ price: 0.5, oneDayPriceChange: -0.2, spread: 0.01, liquidity: 1e6, outcomes: ["Yes", "No"] }, 10000);
  assert.strictEqual(d.action, "NO");
  assert.strictEqual(d.outcomeLabel, "No");
});
test("riskCheck: kill switch, max open, daily loss", () => {
  assert.strictEqual(A.riskCheck({ open: 0, dayPnl: 0, bankroll: 10000, killed: true }).ok, false);
  assert.strictEqual(A.riskCheck({ open: 10, dayPnl: 0, bankroll: 10000 }).ok, false);
  assert.strictEqual(A.riskCheck({ open: 0, dayPnl: -600, bankroll: 10000 }).ok, false);
  assert.strictEqual(A.riskCheck({ open: 1, dayPnl: -100, bankroll: 10000 }).ok, true);
});
test("receipt payload chains prev hash and is deterministic", () => {
  const r = { ts: "t", slug: "s", action: "YES", price: "0.5", forecast: "0.55", stake: 100 };
  assert.strictEqual(A.receiptPayload("abc", r), A.receiptPayload("abc", r));
  assert.notStrictEqual(A.receiptPayload("abc", r), A.receiptPayload("xyz", r));
});
test("brier: perfect=0, coin-flip at 50%=0.25", () => {
  assert.strictEqual(A.brier([[1, 1], [0, 0]]), 0);
  assert.strictEqual(A.brier([[0.5, 1], [0.5, 0]]), 0.25);
  assert.strictEqual(A.brier([]), null);
});
