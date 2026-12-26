#!/usr/bin/env python3
"""Render assets/demo.mp4 + assets/screenshot.png from real snapshot/backtest data (PIL + ffmpeg)."""
import json, pathlib, subprocess, textwrap
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
W, H, FPS = 1280, 720, 12
INK, PAPER, GREEN, RED, AMBER = (20,23,17), (244,240,226), (10,122,66), (184,58,38), (217,147,13)
def font(sz, bold=False):
    for p in ["/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
              "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]:
        try: return ImageFont.truetype(p, sz)
        except Exception: pass
    return ImageFont.load_default()

markets = json.loads((ROOT/"data/markets.json").read_text())["markets"]
bt = json.loads((ROOT/"data/backtest.json").read_text())
m0 = markets[4] if len(markets) > 4 else markets[0]

def base():
    im = Image.new("RGB", (W, H), PAPER); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 54], fill=INK)
    d.text((28, 14), "OddsPulse  ·  real Polymarket odds  ·  paper only", font=font(24), fill=PAPER)
    return im, d

def wrap(d, text, xy, f, fill=INK, width=34, lh=1.25):
    y = xy[1]
    for line in textwrap.wrap(text, width):
        d.text((xy[0], y), line, font=f, fill=fill); y += int(f.size * lh)
    return y

def scene(t):
    im, d = base()
    if t < 3:  # hook
        d.text((70, 150), "Beat", font=font(130, True), fill=INK)
        d.text((70, 290), "the agent.", font=font(130, True), fill=GREEN)
        d.text((70, 480), "Swipe YES/NO on real prediction-market odds.", font=font(34), fill=INK)
        d.text((70, 540), "Then audit why the AI traded — or passed.", font=font(34), fill=INK)
    elif t < 9:  # swipe card
        p = min(1, max(0, (t - 5.5) / 1.2)); dx = int(560 * p * p)
        x, y = 340 + dx, 120
        d.rectangle([x+12, y+12, x+612, y+452], fill=INK)
        d.rectangle([x, y, x+600, y+440], fill=(255,253,244), outline=INK, width=5)
        wrap(d, m0["question"], (x+36, y+36), font(40, True), width=26)
        d.text((x+36, y+300), f"{round(m0['price']*100)}%  {m0['outcomes'][0]}", font=font(64, True), fill=GREEN)
        d.text((x+36, y+385), f"liquidity ${round(m0['liquidity']):,} · spread {round((m0['spread'] or 0)*100,1)}pts", font=font(24), fill=INK)
        if p > 0.15: d.text((x+380, y+40), "YES", font=font(54, True), fill=GREEN)
        d.text((70, 620), "1/10 cards · drag, tap, or arrow keys · guest mode, no wallet", font=font(28), fill=INK)
    elif t < 15:  # agent reveal
        d.text((70, 110), "The agent shows its work", font=font(62, True), fill=INK)
        lines = ["market price            -> forecast",
                 "1d momentum (damped)    cited on card",
                 "favorite-longshot fix   cited on card",
                 "edge after cost >= 2.5pts, else PASS",
                 "quarter-Kelly, capped 2% of bankroll",
                 "spread / liquidity / price-band gates",
                 "kill switch + -5% daily stop"]
        y = 230
        for i, L in enumerate(lines):
            if t > 9.6 + i * 0.55:
                d.text((90, y), "▸ " + L, font=font(32), fill=GREEN if i < 3 else INK)
            y += 56
    elif t < 21:  # honest backtest
        a, b, f = bt["agent"], bt["baseline_always_yes"], bt["baseline_always_favorite"]
        d.text((70, 110), "Backtest, limits printed", font=font(62, True), fill=INK)
        rows = [f"{bt['markets']} real markets · 6h Polymarket history",
                f"agent rule        {a['trades']} trades   ${a['pnl']}  ({a['roi_on_deployed_pct']}%)",
                f"always YES        ${b['pnl']}  ({b['roi_on_deployed_pct']}%)",
                f"always favorite   ${f['pnl']}  ({f['roi_on_deployed_pct']}%)",
                f"Brier agent {bt['brier_agent_vs_7d_price']} vs market {bt['brier_market_vs_7d_price']}",
                "Mostly negative, tiny samples:",
                "NO proven edge yet. We print that."]
        y = 225
        for i, L in enumerate(rows):
            d.text((90, y), L, font=font(34, i >= 5), fill=RED if i >= 5 else INK); y += 58
    else:  # receipts + CTA
        d.text((70, 130), "Every decision receipted.", font=font(64, True), fill=INK)
        d.text((90, 260), "SHA-256 hash chain · pre-committed · tamper-evident", font=font(32), fill=GREEN)
        d.text((90, 340), "Funding buys signal research:", font=font(36, True), fill=INK)
        d.text((90, 410), "news + cross-venue (Polymarket vs Kalshi) edge,", font=font(32), fill=INK)
        d.text((90, 465), "measured against the market, in public.", font=font(32), fill=INK)
        d.text((70, 600), "OddsPulse — play the duel, audit the agent.", font=font(36, True), fill=AMBER)
    return im

frames = ROOT / "assets/frames"; frames.mkdir(exist_ok=True)
for i in range(26 * FPS):
    scene(i / FPS).save(frames / f"f{i:04d}.png")
scene(6.2).save(ROOT / "assets/screenshot.png")
subprocess.run(["ffmpeg", "-y", "-framerate", str(FPS), "-i", str(frames / "f%04d.png"),
                "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20",
                str(ROOT / "assets/demo.mp4")], check=True, capture_output=True)
print("video + screenshot done")
