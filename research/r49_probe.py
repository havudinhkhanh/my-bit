"""Thăm dò: máy GitHub có đọc được nến futures Binance ngay sau 00:00 UTC không, và tệp ngày data.binance.vision đã có chưa."""
import urllib.request, datetime as dt, json
def get(u):
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=20); return r.status, r.read()[:300]
    except Exception as e: return getattr(e, "code", None), str(e)[:200].encode()
y = (dt.datetime.utcnow() - dt.timedelta(days=1)).date()
print("now", dt.datetime.utcnow().isoformat(timespec="minutes"), "yesterday", y)
for u in [f"https://data.binance.vision/data/futures/um/daily/klines/BTCUSDT/1h/BTCUSDT-1h-{y}.zip",
          f"https://data.binance.vision/data/futures/um/daily/klines/ETHUSDT/1h/ETHUSDT-1h-{y}.zip",
          "https://fapi.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval=1h&limit=2",
          "https://fapi1.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval=1h&limit=2",
          "https://www.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval=1h&limit=2",
          "https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1h&limit=2",
          "https://www.okx.com/api/v5/market/history-candles?instId=BTC-USDT-SWAP&bar=1H&limit=2",
          "https://api.bybit.com/v5/market/kline?category=linear&symbol=BTCUSDT&interval=60&limit=2"]:
    s, b = get(u); print(s, u.split("?")[0][:80], b[:120])
