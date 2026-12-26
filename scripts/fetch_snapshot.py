#!/usr/bin/env python3
"""Fetch a real Polymarket snapshot (Gamma keyset) + price history (Data API v2).

Writes data/markets.json (playable cross-section) and data/history.json
(6h price history for the backtest universe). Public read-only APIs, no key.
"""
import json, time, urllib.request, datetime, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = {"User-Agent": "OddsPulse/1.0 (paper-trading research)"}

def get(url):
    return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40))

def main():
    now = datetime.datetime.now(datetime.timezone.utc)
    raw = get("https://gamma-api.polymarket.com/markets/keyset?active=true&closed=false"
              "&limit=200&order=volume24hr&ascending=false")["markets"]
    markets = []
    for m in raw:
        try:
            outcomes = json.loads(m["outcomes"]); prices = [float(x) for x in json.loads(m["outcomePrices"])]
            tokens = json.loads(m["clobTokenIds"])
        except Exception:
            continue
        if len(outcomes) != 2 or not (0.02 <= prices[0] <= 0.98):
            continue
        if float(m.get("liquidityNum") or 0) < 20000:
            continue
        q = m["question"]
        if any(s in q for s in ("Spread:", "O/U", " vs. ", " vs ")):
            continue  # sports game lines: short-lived, not the agent's universe
        try:
            end = datetime.datetime.fromisoformat(m["endDate"].replace("Z", "+00:00"))
            if (end - now).days < 5:
                continue
        except Exception:
            pass
        markets.append({
            "id": m["id"], "question": m["question"], "slug": m["slug"],
            "outcomes": outcomes, "price": prices[0],
            "bestBid": m.get("bestBid"), "bestAsk": m.get("bestAsk"),
            "spread": m.get("spread"),
            "oneDayPriceChange": m.get("oneDayPriceChange"),
            "oneWeekPriceChange": m.get("oneWeekPriceChange"),
            "liquidity": m.get("liquidityNum"), "volume24hr": m.get("volume24hr"),
            "endDate": m.get("endDate"), "tokenId": tokens[0],
            "url": "https://polymarket.com/market/" + m["slug"],
        })
    markets = markets[:24]
    snap = {"fetchedAt": now.isoformat(), "source": "gamma-api.polymarket.com/markets/keyset",
            "note": "Real market snapshot. Prices move; UI tries live fetch first, falls back to this file.",
            "markets": markets}
    (ROOT / "data/markets.json").write_text(json.dumps(snap, indent=1))
    print(f"markets: {len(markets)}")

    history = {}
    for m in markets:
        for attempt in range(3):
            try:
                h = get(f"https://data-api.polymarket.com/v2/prices-history?token_id={m['tokenId']}"
                        "&interval=max&bucket_seconds=21600")
                pts = [[p["timestamp"], p["price"]] for p in h.get("data", [])]
                cutoff = int(now.timestamp()) - 120 * 86400
                pts = [p for p in pts if p[0] >= cutoff]
                if len(pts) >= 40:
                    history[m["slug"]] = {"question": m["question"], "points": pts}
                print(m["slug"][:48], len(pts), flush=True)
                break
            except Exception as e:
                print("history retry", m["slug"][:40], e, flush=True); time.sleep(2)
        time.sleep(0.4)
    out = {"fetchedAt": now.isoformat(),
           "source": "data-api.polymarket.com/v2/prices-history bucket_seconds=21600 (6h), last 120d",
           "series": history}
    (ROOT / "data/history.json").write_text(json.dumps(out))
    print(f"history series: {len(history)}")

if __name__ == "__main__":
    main()
