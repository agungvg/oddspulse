"use strict";
const $ = (id) => document.getElementById(id);
const pct = (x) => Math.round(x * 100) + "%";
const money = (x) => "$" + Math.round(x).toLocaleString("en-US");
let markets = [], deck = [], idx = 0, you = 0, agentScore = 0, streak = 0, receipts = [], lastHash = "GENESIS";

function normalize(raw) {
  return raw.map((m) => {
    if (m.price != null) return m; // snapshot shape
    try {
      const outcomes = JSON.parse(m.outcomes), prices = JSON.parse(m.outcomePrices).map(Number);
      if (outcomes.length !== 2 || prices[0] < 0.02 || prices[0] > 0.98) return null;
      if ((m.liquidityNum || 0) < 20000) return null;
      if (/Spread:|O\/U| vs\.? /.test(m.question)) return null;
      return { question: m.question, slug: m.slug, outcomes, price: prices[0], spread: m.spread,
        oneDayPriceChange: m.oneDayPriceChange, liquidity: m.liquidityNum,
        volume24hr: m.volume24hr, endDate: m.endDate,
        url: "https://polymarket.com/market/" + m.slug };
    } catch { return null; }
  }).filter(Boolean);
}

async function loadMarkets() {
  try {
    const r = await fetch("https://gamma-api.polymarket.com/markets/keyset?active=true&closed=false&limit=200&order=volume24hr&ascending=false");
    if (!r.ok) throw new Error(r.status);
    markets = normalize((await r.json()).markets).slice(0, 24);
    if (!markets.length) throw new Error("empty");
    $("feedBadge").textContent = "● LIVE Polymarket odds";
    $("feedBadge").classList.add("live");
  } catch (e) {
    const snap = await (await fetch("data/markets.json")).json();
    markets = snap.markets;
    $("feedBadge").textContent = "snapshot " + snap.fetchedAt.slice(0, 16).replace("T", " ") + " UTC";
  }
  $("proofMarkets").textContent = markets.length;
  $("tickerTrack").textContent = markets.map((m) =>
    m.question + "  " + pct(m.price) + " " + (m.outcomes ? m.outcomes[0] : "Yes")).join("   ◆   ");
  deck = markets.slice(0, 10); idx = 0; renderCard();
}

function renderCard() {
  const stack = $("cardStack");
  $("scoreCard").textContent = Math.min(idx + 1, 10) + "/10";
  if (idx >= deck.length) {
    stack.innerHTML = '<div class="card"><div class="q">' +
      (you > agentScore ? "You beat the agent." : you === agentScore ? "Dead heat." : "The agent wins this round.") +
      '</div><p>Edge points — you ' + you + ", agent " + agentScore +
      '. Rematch with fresh odds, or run the agent below and audit its receipts.</p></div>';
    $("btnShare").hidden = false; $("btnRestart").hidden = false;
    return;
  }
  const m = deck[idx], day = m.oneDayPriceChange;
  stack.innerHTML = '<div class="card" id="topCard"><div class="stamp yes">YES</div><div class="stamp no">NO</div>' +
    '<div class="q">' + escapeHtml(m.question) + "</div>" +
    '<div class="meta"><span class="odds">' + pct(m.price) + " <small>" + escapeHtml(m.outcomes[0]) + "</small></span>" +
    "<span>" + (day == null ? "1d —" : '<span class="' + (day >= 0 ? "up" : "down") + '">1d ' + (day >= 0 ? "▲" : "▼") + " " + Math.abs(day * 100).toFixed(1) + "pts</span>") +
    "<br>liquidity " + money(m.liquidity || 0) + " · spread " + (m.spread == null ? "—" : (m.spread * 100).toFixed(1) + "pts") +
    '<br><a href="' + m.url + '" target="_blank" rel="noopener">source market ↗</a></span></div></div>';
  attachDrag($("topCard"));
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

function attachDrag(card) {
  let x0 = null;
  card.addEventListener("pointerdown", (e) => { x0 = e.clientX; card.setPointerCapture(e.pointerId); });
  card.addEventListener("pointermove", (e) => {
    if (x0 == null) return;
    const dx = e.clientX - x0;
    card.style.transform = "translateX(" + dx + "px) rotate(" + dx / 18 + "deg)";
    card.querySelector(".stamp.yes").style.opacity = dx > 40 ? 1 : 0;
    card.querySelector(".stamp.no").style.opacity = dx < -40 ? 1 : 0;
  });
  card.addEventListener("pointerup", (e) => {
    if (x0 == null) return;
    const dx = e.clientX - x0; x0 = null;
    if (dx > 110) return play("YES", card);
    if (dx < -110) return play("NO", card);
    card.style.transform = "";
  });
}

function play(choice, cardEl) {
  if (idx >= deck.length) return;
  const m = deck[idx];
  const d = OddsPulse.decide(m, 10000);
  // Edge points: picking the side the forecast favors captures its edge; PASS captures 0.
  const agentPts = d.action === "PASS" ? 0 : Math.max(0, Math.round(d.edge * 1000));
  const yourPts = choice === "PASS" ? 0 : (choice === d.side ? agentPts : -agentPts);
  you += yourPts; agentScore += agentPts;
  streak = yourPts > 0 ? streak + 1 : 0;
  $("scoreYou").textContent = you; $("scoreAgent").textContent = agentScore; $("scoreStreak").textContent = streak;
  $("reveal").innerHTML =
    "<b>Agent: " + d.action + "</b> · market " + pct(d.price) + " → forecast " + pct(d.forecast) +
    " · edge " + (d.edge * 100).toFixed(1) + "pts after cost" +
    (d.action !== "PASS" ? " · paper stake $" + d.stake.toFixed(2) + " on " + escapeHtml(d.outcomeLabel) : "") +
    "<br>Reasons: " + d.reasons.map((r) => escapeHtml(r.label) + " " + (r.value >= 0 ? "+" : "") + (r.value * 100).toFixed(1) + "pts").join(" · ") +
    (d.gates.length ? "<br>Gate: " + escapeHtml(d.gates.join("; ")) : "") +
    "<br>You: " + choice + " (" + (yourPts >= 0 ? "+" : "") + yourPts + " pts)";
  idx++;
  if (cardEl) { cardEl.style.transition = "transform .25s"; cardEl.style.transform = "translateX(" + (choice === "YES" ? 600 : choice === "NO" ? -600 : 0) + "px) rotate(" + (choice === "YES" ? 14 : -14) + "deg)"; setTimeout(renderCard, 240); }
  else renderCard();
}
$("btnYes").onclick = () => play("YES");
$("btnNo").onclick = () => play("NO");
$("btnPass").onclick = () => play("PASS");
$("btnRestart").onclick = () => { you = agentScore = streak = idx = 0; $("scoreYou").textContent = $("scoreAgent").textContent = $("scoreStreak").textContent = 0; $("btnShare").hidden = $("btnRestart").hidden = true; $("reveal").innerHTML = ""; loadMarkets(); };
document.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") play("YES"); if (e.key === "ArrowLeft") play("NO"); });

$("btnShare").onclick = () => {
  const c = document.createElement("canvas"); c.width = 1200; c.height = 630;
  const g = c.getContext("2d");
  g.fillStyle = "#f4f0e2"; g.fillRect(0, 0, 1200, 630);
  g.strokeStyle = "#141711"; g.lineWidth = 10; g.strokeRect(24, 24, 1152, 582);
  g.fillStyle = "#141711"; g.font = "700 92px Georgia"; g.fillText("Beat the agent.", 70, 170);
  g.font = "44px monospace";
  g.fillText("YOU " + you + "  ·  AGENT " + agentScore, 70, 300);
  g.fillText(you > agentScore ? "I won the OddsPulse duel." : "The OddsPulse agent won.", 70, 380);
  g.font = "30px monospace"; g.fillText("Real Polymarket odds · paper only · receipts on-chain of hashes", 70, 520);
  const a = document.createElement("a"); a.download = "oddspulse-share.png"; a.href = c.toDataURL("image/png"); a.click();
};

async function sha256(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
$("btnRun").onclick = async () => {
  const risk = OddsPulse.riskCheck({ open: receipts.filter((r) => r.action !== "PASS").length, dayPnl: 0, bankroll: 10000, killed: $("killSwitch").checked });
  const out = [];
  for (const m of markets) {
    const d = OddsPulse.decide(m, 10000);
    const action = risk.ok ? d.action : "PASS";
    const rec = { ts: new Date().toISOString(), slug: m.slug, action, price: d.price.toFixed(4), forecast: d.forecast.toFixed(4), stake: action === "PASS" ? 0 : d.stake };
    rec.hash = await sha256(OddsPulse.receiptPayload(lastHash, rec));
    rec.prev = lastHash; lastHash = rec.hash; receipts.push(rec);
    out.push('<article class="tile"><span class="verdict ' + (action === "PASS" ? "pass" : "trade") + '">' + action + "</span>" +
      "<h3>" + escapeHtml(m.question) + "</h3>market " + pct(d.price) + " → forecast " + pct(d.forecast) +
      "<br>edge " + (d.edge * 100).toFixed(1) + "pts" + (action !== "PASS" ? " · stake $" + d.stake.toFixed(2) + " on " + escapeHtml(d.outcomeLabel) : "") +
      "<br>" + escapeHtml(risk.ok ? (d.gates.join("; ") || "all gates passed") : risk.reason) + "</article>");
  }
  $("agentOut").innerHTML = out.join("");
  $("receipts").innerHTML = receipts.slice(-12).map((r) =>
    "<li>" + r.ts.slice(11, 19) + " " + escapeHtml(r.slug) + " <b>" + r.action + "</b> $" + r.stake +
    "<br>sha256 " + r.hash.slice(0, 24) + "… ← " + String(r.prev).slice(0, 24) + "…</li>").join("");
};

async function loadBacktest() {
  try {
    const bt = await (await fetch("data/backtest.json")).json();
    $("proofTrades").textContent = bt.agent.trades;
    $("proofBrier").textContent = bt.brier_agent_vs_7d_price + " / " + bt.brier_market_vs_7d_price;
    $("btMeta").textContent = bt.markets + " real markets · 6h Polymarket price history · fetched " + bt.fetchedAt.slice(0, 10) +
      " · $200 fixed paper stake, 7-day hold, 1.5% round-trip cost, non-overlapping. Walk-forward: forecast uses only past prices.";
    const tile = (t, s) => '<article class="tile"><h3>' + t + "</h3>PnL <b>$" + s.pnl + "</b> · ROI on deployed " + s.roi_on_deployed_pct +
      "%<br>hit rate " + s.hit_rate_pct + "% · avg $" + s.avg_pnl + " · median $" + s.median_pnl +
      "<br>max drawdown $" + s.max_drawdown + " · best $" + s.best + " · worst $" + s.worst + "</article>";
    $("btStats").innerHTML = tile("Agent rule", bt.agent) + tile("Baseline: always YES", bt.baseline_always_yes) +
      tile("Baseline: always favorite", bt.baseline_always_favorite) +
      '<article class="tile"><h3>Forecast quality</h3>Brier vs 7d-ahead price — agent ' + bt.brier_agent_vs_7d_price +
      " vs raw market " + bt.brier_market_vs_7d_price + " (" + bt.forecast_samples + " samples). Lower wins; if the market wins, we print that too.</article>";
    $("btLimits").innerHTML = bt.limits.map((l) => "<li>" + escapeHtml(l) + "</li>").join("") +
      "<li>Sensitivity (all 9 shown, none cherry-picked): " + bt.sensitivity_all_shown.map((s) =>
        "edge≥" + s.min_edge_pts.toFixed(1) + "pts/" + s.hold_days + "d: " + s.trades + " trades, $" + s.pnl).join(" · ") +
      ". Mostly negative on tiny samples = <b>no proven edge yet</b>. The product is the risk/receipt/consumer layer; alpha is the research funding would buy.</li>";
    const pts = bt.equity_curve; if (pts.length > 1) {
      const vals = pts.map((p) => p[1]), lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
      const X = (i) => 30 + i * 660 / (pts.length - 1), Y = (v) => 190 - (v - lo) / ((hi - lo) || 1) * 160;
      $("btCurve").innerHTML = '<line x1="30" x2="690" y1="' + Y(0) + '" y2="' + Y(0) + '" stroke="#141711" stroke-dasharray="4"/>' +
        '<polyline fill="none" stroke="' + (vals[vals.length - 1] >= 0 ? "#0a7a42" : "#b83a26") + '" stroke-width="3" points="' +
        pts.map((p, i) => X(i).toFixed(1) + "," + Y(p[1]).toFixed(1)).join(" ") + '"/>' +
        '<text x="34" y="24" font-family="monospace" font-size="14">cumulative paper PnL $' + vals[vals.length - 1] + "</text>";
    }
  } catch (e) { $("btMeta").textContent = "Backtest file not loaded (" + e.message + "). Run scripts/backtest.py."; }
}
loadMarkets(); loadBacktest();
