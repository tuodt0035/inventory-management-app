import yfinance as yf

def get_stock_info(symbol: str):
    """
    Fetch current stock info and 1y price action.
    """
    ticker = yf.Ticker(symbol)
    hist = ticker.history(period="1y")
    info = ticker.info
    
    history_data = []
    change = 0
    percent = 0
    
    if not hist.empty:
        hist.reset_index(inplace=True)
        hist['time'] = hist['Date'].dt.strftime('%Y-%m-%d')
        hist.rename(columns={'Open': 'open', 'High': 'high', 'Low': 'low', 'Close': 'close', 'Volume': 'volume'}, inplace=True)
        history_data = hist[['time', 'open', 'high', 'low', 'close', 'volume']].to_dict(orient="records")
        
        if len(history_data) >= 2:
            last = history_data[-1]['close']
            prev = history_data[-2]['close']
            change = last - prev
            percent = (change / prev) * 100
            
    current_price = info.get("currentPrice", history_data[-1]['close'] if history_data else 0)
    
    name = info.get("longName", info.get("shortName", symbol))
    if symbol.endswith(".T"):
        try:
            import requests, re
            headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
            r = requests.get(f'https://finance.yahoo.co.jp/quote/{symbol}', timeout=5, headers=headers)
            if r.status_code == 200:
                match = re.search(r'<title>(.*?)【', r.text)
                if match:
                    name = match.group(1).strip()
        except Exception:
            pass

    return {
        "symbol": symbol,
        "name": name,
        "current_price": current_price,
        "change": round(change, 2),
        "percent": round(percent, 2),
        "recent_history": history_data
    }
