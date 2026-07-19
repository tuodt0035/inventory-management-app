import React, { useEffect, useRef, useMemo, useState } from 'react';
import { createChart, ColorType, CrosshairMode, CandlestickSeries, LineSeries, HistogramSeries, LineStyle } from 'lightweight-charts';
import { Settings, MousePointer2, Crosshair, PenTool, Plus, Search, Trash2 } from 'lucide-react';

function calculateIndicators(data: any[]) {
  const period = 20;
  const multiplier = 2;
  const result = data.map(d => ({ ...d, sma: null, upper: null, lower: null, rsi: null }));
  
  // Calculate SMA and Bollinger Bands
  for (let i = period - 1; i < data.length; i++) {
    const slice = data.slice(i - period + 1, i + 1);
    const sum = slice.reduce((a, b) => a + b.close, 0);
    const sma = sum / period;
    
    const variance = slice.reduce((a, b) => a + Math.pow(b.close - sma, 2), 0) / period;
    const sd = Math.sqrt(variance);
    
    result[i].sma = sma;
    result[i].upper = sma + sd * multiplier;
    result[i].lower = sma - sd * multiplier;
  }

  // Calculate RSI (14 period)
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= 14 && i < data.length; i++) {
    const change = data[i].close - data[i-1].close;
    if (change >= 0) gains += change;
    else losses -= change;
  }
  let avgGain = gains / 14;
  let avgLoss = losses / 14;
  
  for (let i = 14; i < data.length; i++) {
    const change = data[i].close - data[i-1].close;
    avgGain = (avgGain * 13 + (change > 0 ? change : 0)) / 14;
    avgLoss = (avgLoss * 13 + (change < 0 ? -change : 0)) / 14;
    
    let rs = avgGain / (avgLoss === 0 ? 1 : avgLoss);
    result[i].rsi = 100 - (100 / (1 + rs));
  }
  
  // Calculate MACD (12, 26, 9)
  const calcEMA = (dataList: number[], period: number) => {
    const k = 2 / (period + 1);
    const ema = new Array(dataList.length).fill(null);
    let sum = 0;
    for(let i=0; i<period && i<dataList.length; i++) sum += dataList[i];
    if(dataList.length >= period) ema[period-1] = sum / period;
    for(let i=period; i<dataList.length; i++) {
      ema[i] = (dataList[i] - ema[i-1]) * k + ema[i-1];
    }
    return ema;
  };

  const closePrices = data.map(d => d.close);
  const ema12 = calcEMA(closePrices, 12);
  const ema26 = calcEMA(closePrices, 26);
  
  const macdLine = new Array(data.length).fill(null);
  for(let i=0; i<data.length; i++) {
    if(ema12[i] !== null && ema26[i] !== null) macdLine[i] = ema12[i] - ema26[i];
  }
  
  const signalLine = new Array(data.length).fill(null);
  const startIdx = 25; // 26 - 1
  if(startIdx + 9 <= data.length) {
    let sum = 0;
    for(let i=startIdx; i<startIdx+9; i++) sum += macdLine[i];
    signalLine[startIdx+8] = sum / 9;
    const k = 2 / 10;
    for(let i=startIdx+9; i<data.length; i++) {
      signalLine[i] = (macdLine[i] - signalLine[i-1]) * k + signalLine[i-1];
    }
  }

  for(let i=0; i<data.length; i++) {
    result[i].macd = macdLine[i];
    result[i].signal = signalLine[i];
    result[i].macdHist = (macdLine[i] !== null && signalLine[i] !== null) ? macdLine[i] - signalLine[i] : null;
  }
  
  return result;
}

const defaultWatchlist = [
  { symbol: 'SOXL', name: 'Direxion Daily Semi Bull 3X', price: '...', change: '...', percent: '...', isUp: true },
  { symbol: '5101.T', name: '横浜ゴム', price: '...', change: '...', percent: '...', isUp: true },
  { symbol: '6361.T', name: '荏原製作所', price: '...', change: '...', percent: '...', isUp: true },
  { symbol: '8053.T', name: '住友商事', price: '...', change: '...', percent: '...', isUp: true },
];

const getInitialWatchlist = () => {
  const saved = localStorage.getItem('ai_trading_app_watchlist');
  if (saved) {
    try {
      const symbols = JSON.parse(saved);
      if (Array.isArray(symbols) && symbols.length > 0) {
        return symbols.map(sym => ({ symbol: sym, name: 'Loading...', price: '...', change: '...', percent: '...', isUp: true }));
      }
    } catch(e) {}
  }
  return defaultWatchlist;
};

interface DashboardProps {
  activeSymbol: string;
  setActiveSymbol: (symbol: string) => void;
}

export function Dashboard({ activeSymbol, setActiveSymbol }: DashboardProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const rsiContainerRef = useRef<HTMLDivElement>(null);
  const macdContainerRef = useRef<HTMLDivElement>(null);

  const [watchlist, setWatchlist] = useState(getInitialWatchlist);
  const [activeStockData, setActiveStockData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [newSymbol, setNewSymbol] = useState('');
  
  const [crosshairMode, setCrosshairMode] = useState<'normal' | 'magnet'>('normal');
  const [timeRange, setTimeRange] = useState('1Y');
  const chartsRef = useRef<any[]>([]);

  const [watchlistWidth, setWatchlistWidth] = useState(300);

  const startResizingWatchlist = React.useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const startWidth = watchlistWidth;
    const startX = e.clientX;

    const doDrag = (dragEvent: MouseEvent) => {
      setWatchlistWidth(Math.max(200, Math.min(600, startWidth - (dragEvent.clientX - startX))));
    };

    const stopDrag = () => {
      document.removeEventListener('mousemove', doDrag);
      document.removeEventListener('mouseup', stopDrag);
    };

    document.addEventListener('mousemove', doDrag);
    document.addEventListener('mouseup', stopDrag);
  }, [watchlistWidth]);

  // Save watchlist to localStorage
  useEffect(() => {
    const symbols = watchlist.map(w => w.symbol);
    localStorage.setItem('ai_trading_app_watchlist', JSON.stringify(symbols));
  }, [watchlist]);

  // Fetch initial watchlist data
  useEffect(() => {
    const fetchWatchlist = async () => {
      const initialItems = getInitialWatchlist();
      const promises = initialItems.map(async (item) => {
        try {
          const res = await fetch(`http://127.0.0.1:8000/api/stock/${item.symbol}`);
          const json = await res.json();
          if (json.status === 'success') {
            return {
              ...item,
              price: Number(json.data.current_price).toFixed(2),
              change: (json.data.change > 0 ? '+' : '') + Number(json.data.change).toFixed(2),
              percent: (json.data.percent > 0 ? '+' : '') + Number(json.data.percent).toFixed(2) + '%',
              isUp: json.data.change >= 0,
              name: json.data.name
            };
          }
        } catch (e) {
          return { ...item, name: 'Fetch Error', price: '-', change: '-', percent: '-' };
        }
        return item;
      });
      const updatedList = await Promise.all(promises);
      setWatchlist(prev => {
        const newItems = prev.filter(p => !updatedList.some(u => u.symbol === p.symbol));
        return [...updatedList, ...newItems];
      });
    };
    fetchWatchlist();
  }, []);

  // Fetch actual data
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const res = await fetch(`http://127.0.0.1:8000/api/stock/${activeSymbol}`);
        const json = await res.json();
        if(json.status === 'success') {
          setActiveStockData(json.data);
          
          // Update watchlist with latest info or add it if not exists
          setWatchlist(prev => {
            let updated = false;
            const nextList = prev.map(item => {
              if(item.symbol === activeSymbol) {
                 updated = true;
                 return {
                   ...item,
                   price: Number(json.data.current_price).toFixed(2),
                   change: (json.data.change > 0 ? '+' : '') + Number(json.data.change).toFixed(2),
                   percent: (json.data.percent > 0 ? '+' : '') + Number(json.data.percent).toFixed(2) + '%',
                   isUp: json.data.change >= 0,
                   name: json.data.name
                 };
              }
              return item;
            });
            if (!updated) {
               nextList.unshift({
                   symbol: activeSymbol,
                   price: Number(json.data.current_price).toFixed(2),
                   change: (json.data.change > 0 ? '+' : '') + Number(json.data.change).toFixed(2),
                   percent: (json.data.percent > 0 ? '+' : '') + Number(json.data.percent).toFixed(2) + '%',
                   isUp: json.data.change >= 0,
                   name: json.data.name
               });
            }
            return nextList;
          });
        } else {
            console.error("API error", json.message);
        }
      } catch (e) {
        console.error("Failed to fetch stock data", e);
        setWatchlist(prev => prev.map(item => item.symbol === activeSymbol ? { ...item, name: 'Fetch Error', price: '-', change: '-', percent: '-' } : item));
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [activeSymbol]);

  // Transform Data
  const { chartData, rsiData, volumeData, bollingerData, macdData } = useMemo(() => {
    if (!activeStockData || !activeStockData.recent_history) {
        return { chartData: [], rsiData: [], volumeData: [], bollingerData: {sma:[], upper:[], lower:[]}, macdData: {macd:[], signal:[], hist:[]} };
    }
    const rawData = activeStockData.recent_history;
    const enriched = calculateIndicators(rawData);
    
    return {
      chartData: enriched.map((d:any) => ({ time: d.time, open: d.open, high: d.high, low: d.low, close: d.close })),
      volumeData: enriched.map((d:any) => ({ time: d.time, value: d.volume, color: d.close >= d.open ? 'rgba(0, 230, 118, 0.5)' : 'rgba(255, 82, 82, 0.5)' })),
      rsiData: enriched.filter((d:any) => d.rsi !== null).map((d:any) => ({ time: d.time, value: d.rsi })),
      bollingerData: {
        sma: enriched.filter((d:any) => d.sma !== null).map((d:any) => ({ time: d.time, value: d.sma })),
        upper: enriched.filter((d:any) => d.upper !== null).map((d:any) => ({ time: d.time, value: d.upper })),
        lower: enriched.filter((d:any) => d.lower !== null).map((d:any) => ({ time: d.time, value: d.lower })),
      },
      macdData: {
        macd: enriched.filter((d:any) => d.macd !== null).map((d:any) => ({ time: d.time, value: d.macd })),
        signal: enriched.filter((d:any) => d.signal !== null).map((d:any) => ({ time: d.time, value: d.signal })),
        hist: enriched.filter((d:any) => d.macdHist !== null).map((d:any) => ({ time: d.time, value: d.macdHist, color: d.macdHist >= 0 ? '#00E676' : '#FF5252' })),
      }
    };
  }, [activeStockData]);

  useEffect(() => {
    if (!chartContainerRef.current || !rsiContainerRef.current || !macdContainerRef.current) return;

    chartContainerRef.current.innerHTML = '';
    rsiContainerRef.current.innerHTML = '';
    macdContainerRef.current.innerHTML = '';

    // --- Main Chart ---
    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: '#8A91A5',
      },
      grid: {
        vertLines: { color: '#2A2E39', style: LineStyle.Dotted },
        horzLines: { color: '#2A2E39', style: LineStyle.Dotted },
      },
      crosshair: { 
        mode: crosshairMode === 'normal' ? CrosshairMode.Normal : CrosshairMode.Magnet,
        vertLine: { color: '#8A91A5', style: LineStyle.Dashed, labelBackgroundColor: '#131722' },
        horzLine: { color: '#8A91A5', style: LineStyle.Dashed, labelBackgroundColor: '#131722' },
      },
      rightPriceScale: { borderColor: '#2A2E39' },
      timeScale: { borderColor: '#2A2E39', visible: false, rightOffset: 5 },
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '', 
    });
    chart.priceScale('').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 }, visible: false });
    if(volumeData.length > 0) volumeSeries.setData(volumeData);

    const candlestickSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#00E676', downColor: '#FF5252', borderVisible: true,
      borderColor: '#00E676', borderUpColor: '#00E676', borderDownColor: '#FF5252',
      wickUpColor: '#00E676', wickDownColor: '#FF5252',
    });
    if(chartData.length > 0) candlestickSeries.setData(chartData);

    const upperBand = chart.addSeries(LineSeries, { color: 'rgba(33, 150, 243, 0.6)', lineWidth: 1 });
    const lowerBand = chart.addSeries(LineSeries, { color: 'rgba(33, 150, 243, 0.6)', lineWidth: 1 });
    const smaBand = chart.addSeries(LineSeries, { color: '#FFB74D', lineWidth: 2 });
    
    if(bollingerData.upper.length > 0) upperBand.setData(bollingerData.upper);
    if(bollingerData.lower.length > 0) lowerBand.setData(bollingerData.lower);
    if(bollingerData.sma.length > 0) smaBand.setData(bollingerData.sma);

    // --- RSI Chart ---
    const rsiChart = createChart(rsiContainerRef.current, {
      layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: '#8A91A5' },
      grid: { vertLines: { color: '#2A2E39', style: LineStyle.Dotted }, horzLines: { color: '#2A2E39', style: LineStyle.Dotted } },
      rightPriceScale: { borderColor: '#2A2E39' },
      timeScale: { borderColor: '#2A2E39', visible: false, rightOffset: 5 },
      crosshair: { 
        mode: crosshairMode === 'normal' ? CrosshairMode.Normal : CrosshairMode.Magnet,
        vertLine: { color: '#8A91A5', style: LineStyle.Dashed, labelBackgroundColor: '#131722' }, 
        horzLine: { color: '#8A91A5', style: LineStyle.Dashed, labelBackgroundColor: '#131722' } 
      },
    });

    const rsiSeries = rsiChart.addSeries(LineSeries, { color: '#e040fb', lineWidth: 2 });
    if(rsiData.length > 0) rsiSeries.setData(rsiData);
    rsiSeries.createPriceLine({ price: 70, color: '#2A2E39', lineWidth: 1, lineStyle: LineStyle.Dashed });
    rsiSeries.createPriceLine({ price: 30, color: '#2A2E39', lineWidth: 1, lineStyle: LineStyle.Dashed });

    // --- MACD Chart ---
    const macdChart = createChart(macdContainerRef.current!, {
      layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: '#8A91A5' },
      grid: { vertLines: { color: '#2A2E39', style: LineStyle.Dotted }, horzLines: { color: '#2A2E39', style: LineStyle.Dotted } },
      rightPriceScale: { borderColor: '#2A2E39' },
      timeScale: { borderColor: '#2A2E39', rightOffset: 5 },
      crosshair: { 
        mode: crosshairMode === 'normal' ? CrosshairMode.Normal : CrosshairMode.Magnet,
        vertLine: { color: '#8A91A5', style: LineStyle.Dashed, labelBackgroundColor: '#131722' }, 
        horzLine: { color: '#8A91A5', style: LineStyle.Dashed, labelBackgroundColor: '#131722' } 
      },
    });

    const macdHistSeries = macdChart.addSeries(HistogramSeries, {});
    if(macdData.hist.length > 0) macdHistSeries.setData(macdData.hist);
    const macdLineSeries = macdChart.addSeries(LineSeries, { color: '#2196F3', lineWidth: 2 });
    if(macdData.macd.length > 0) macdLineSeries.setData(macdData.macd);
    const signalLineSeries = macdChart.addSeries(LineSeries, { color: '#FFB74D', lineWidth: 2 });
    if(macdData.signal.length > 0) signalLineSeries.setData(macdData.signal);

    const charts = [chart, rsiChart, macdChart];
    chartsRef.current = charts;

    charts.forEach(c => {
      c.timeScale().subscribeVisibleTimeRangeChange((range) => {
        if(range) {
          charts.forEach(otherChart => {
            if (otherChart !== c) otherChart.timeScale().setVisibleRange(range);
          });
        }
      });
    });

    // Initial fit
    charts.forEach(c => c.timeScale().fitContent());

    const handleResize = (entries: ResizeObserverEntry[]) => {
      entries.forEach(entry => {
        if (entry.target === chartContainerRef.current) {
          chart.applyOptions({ width: entry.contentRect.width, height: entry.contentRect.height });
        } else if (entry.target === rsiContainerRef.current) {
          rsiChart.applyOptions({ width: entry.contentRect.width, height: entry.contentRect.height });
        } else if (entry.target === macdContainerRef.current) {
          macdChart.applyOptions({ width: entry.contentRect.width, height: entry.contentRect.height });
        }
      });
    };

    const observer = new ResizeObserver(handleResize);
    if (chartContainerRef.current) observer.observe(chartContainerRef.current);
    if (rsiContainerRef.current) observer.observe(rsiContainerRef.current);
    if (macdContainerRef.current) observer.observe(macdContainerRef.current);

    return () => {
      observer.disconnect();
      charts.forEach(c => c.remove());
      chartsRef.current = [];
    };
  }, [chartData, volumeData, rsiData, bollingerData, macdData, activeSymbol]);

  // Apply time range
  useEffect(() => {
    if (chartsRef.current.length === 0 || chartData.length === 0) return;
    const mainChart = chartsRef.current[0];
    const dataLen = chartData.length;
    if (timeRange === '1M') {
       mainChart.timeScale().setVisibleLogicalRange({ from: Math.max(0, dataLen - 20), to: dataLen - 1 });
    } else if (timeRange === '3M') {
       mainChart.timeScale().setVisibleLogicalRange({ from: Math.max(0, dataLen - 60), to: dataLen - 1 });
    } else if (timeRange === '6M') {
       mainChart.timeScale().setVisibleLogicalRange({ from: Math.max(0, dataLen - 120), to: dataLen - 1 });
    } else if (timeRange === '1Y') {
       mainChart.timeScale().fitContent();
    }
  }, [timeRange, chartData]);

  // Apply crosshair mode
  useEffect(() => {
    if (chartsRef.current.length === 0) return;
    const mode = crosshairMode === 'normal' ? CrosshairMode.Normal : CrosshairMode.Magnet;
    chartsRef.current.forEach(c => c.applyOptions({ crosshair: { mode } }));
  }, [crosshairMode]);

  const handleAddSymbol = (e: React.FormEvent) => {
    e.preventDefault();
    if(newSymbol.trim()) {
      const sym = newSymbol.trim().toUpperCase();
      if(!watchlist.find(w => w.symbol === sym)) {
         setWatchlist([{ symbol: sym, name: 'Loading...', price: '...', change: '...', percent: '...', isUp: true }, ...watchlist]);
      }
      setNewSymbol('');
      setActiveSymbol(sym);
    }
  }

  const activeStock = activeStockData || {};
  const currentPrice = activeStock.current_price || 0;
  const change = activeStock.change || 0;
  const percent = activeStock.percent || 0;
  const isUp = change >= 0;

  const latestRsi = rsiData.length > 0 ? rsiData[rsiData.length-1].value.toFixed(2) : '0.00';
  const latestMacd = macdData.macd.length > 0 ? macdData.macd[macdData.macd.length-1].value.toFixed(2) : '0.00';
  const latestSignal = macdData.signal.length > 0 ? macdData.signal[macdData.signal.length-1].value.toFixed(2) : '0.00';
  const latestHist = macdData.hist.length > 0 ? macdData.hist[macdData.hist.length-1].value.toFixed(2) : '0.00';
  const latestOpen = chartData.length > 0 ? chartData[chartData.length-1].open.toFixed(2) : '0.00';
  const latestHigh = chartData.length > 0 ? chartData[chartData.length-1].high.toFixed(2) : '0.00';
  const latestLow = chartData.length > 0 ? chartData[chartData.length-1].low.toFixed(2) : '0.00';
  const latestClose = chartData.length > 0 ? chartData[chartData.length-1].close.toFixed(2) : '0.00';

  return (
    <div className="flex flex-1 w-full h-full bg-[var(--color-premium-bg)] text-[var(--color-premium-text)] font-sans relative">
      {isLoading && (
         <div className="absolute inset-0 bg-black/60 z-50 flex items-center justify-center backdrop-blur-sm">
            <div className="text-white text-lg font-semibold flex items-center gap-3">
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              Loading Data...
            </div>
         </div>
      )}

      {/* Left Toolbar */}
      <div className="w-12 border-r border-[var(--color-premium-border)] flex flex-col items-center py-2 gap-4 shrink-0 bg-[var(--color-premium-toolbar)]">
        <button 
          onClick={() => setCrosshairMode('normal')}
          className={`p-2 rounded ${crosshairMode === 'normal' ? 'text-white bg-[var(--color-premium-accent)]' : 'text-[var(--color-premium-accent)] hover:bg-[var(--color-premium-card)]'}`}
          title="通常ポインター"
        >
          <MousePointer2 size={18} />
        </button>
        <button 
          onClick={() => setCrosshairMode('magnet')}
          className={`p-2 rounded ${crosshairMode === 'magnet' ? 'text-white bg-[var(--color-premium-accent)]' : 'text-[var(--color-premium-muted)] hover:bg-[var(--color-premium-card)]'}`}
          title="マグネット"
        >
          <Crosshair size={18} />
        </button>
        <button 
          className="p-2 text-[var(--color-premium-muted)] hover:bg-[var(--color-premium-card)] rounded opacity-50 cursor-not-allowed"
          title="描画ツール (現在未対応)"
        >
          <PenTool size={18} />
        </button>
        <div className="w-4 h-0.5 bg-yellow-400 rotate-45 my-2"></div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Toolbar */}
        <div className="h-12 border-b border-[var(--color-premium-border)] flex items-center px-4 gap-4 bg-[var(--color-premium-toolbar)] shrink-0">
          <div className="flex items-center gap-2 font-semibold text-lg">
            <span className="w-6 h-6 rounded-full bg-[var(--color-premium-accent)] text-white flex items-center justify-center text-xs">{activeSymbol[0] || 'S'}</span>
            {activeSymbol}
          </div>
          <div className="h-4 w-px bg-[var(--color-premium-border)]"></div>
          <div className="flex gap-2 text-sm font-medium text-[var(--color-premium-muted)]">
            <button onClick={() => setTimeRange('1M')} className={`hover:text-[var(--color-premium-accent)] ${timeRange === '1M' ? 'text-[var(--color-premium-accent)]' : ''}`}>1ヶ月</button>
            <button onClick={() => setTimeRange('3M')} className={`hover:text-[var(--color-premium-accent)] ${timeRange === '3M' ? 'text-[var(--color-premium-accent)]' : ''}`}>3ヶ月</button>
            <button onClick={() => setTimeRange('6M')} className={`hover:text-[var(--color-premium-accent)] ${timeRange === '6M' ? 'text-[var(--color-premium-accent)]' : ''}`}>半年</button>
            <button onClick={() => setTimeRange('1Y')} className={`hover:text-[var(--color-premium-accent)] ${timeRange === '1Y' ? 'text-[var(--color-premium-accent)]' : ''}`}>1年</button>
          </div>
          <div className="h-4 w-px bg-[var(--color-premium-border)]"></div>
          <button className="text-sm font-medium text-[var(--color-premium-muted)] hover:text-[var(--color-premium-text)] flex items-center gap-1">
            <Settings size={14} />
            ボリンジャーバンド (20, 2)
          </button>
        </div>

        {/* Charts Container */}
        <div className="flex-1 flex flex-col relative min-h-0">
          {!isLoading && chartData.length === 0 && (
             <div className="absolute inset-0 z-40 flex items-center justify-center pointer-events-none">
                <span className="bg-[var(--color-premium-card)] px-4 py-2 rounded text-sm text-[var(--color-premium-muted)] shadow-xl border border-[var(--color-premium-border)]">
                  データが見つかりません。日本の銘柄は「.T」を付けてみてください (例: 7203.T)
                </span>
             </div>
          )}
          {/* Main Chart Label */}
          <div className="absolute top-2 left-4 z-10 text-sm pointer-events-none">
            <div className="flex items-end gap-2">
              <span className="font-semibold text-lg text-[var(--color-premium-text)]">{activeStockData?.name ? `${activeStockData.name} (${activeSymbol})` : activeSymbol}</span>
              <span className="text-[var(--color-premium-muted)] pb-0.5">1D</span>
            </div>
            <div className="flex gap-3 text-xs mt-1">
              <span>始 <span className="text-[var(--color-premium-success)]">{latestOpen}</span></span>
              <span>高 <span className="text-[var(--color-premium-success)]">{latestHigh}</span></span>
              <span>安 <span className="text-[var(--color-premium-danger)]">{latestLow}</span></span>
              <span>終 <span className="text-[var(--color-premium-success)]">{latestClose}</span></span>
            </div>
          </div>
          
          <div ref={chartContainerRef} className="flex-[3] w-full relative min-h-0 overflow-hidden" />
          
          {/* Divider */}
          <div className="h-1 bg-[var(--color-premium-card)] border-y border-[var(--color-premium-border)] relative cursor-ns-resize group shrink-0">
             <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 flex items-center">
                <div className="w-8 h-1 rounded bg-[var(--color-premium-border)] group-hover:bg-[var(--color-premium-accent)]"></div>
             </div>
          </div>

          {/* Sub Chart Label (RSI) */}
          <div className="absolute bottom-[35%] left-4 z-10 text-xs font-semibold bg-[var(--color-premium-card)]/80 backdrop-blur-md px-1 rounded pointer-events-none">
             RSI 14 close <span className="text-[#9c27b0]">{latestRsi}</span>
          </div>

          <div ref={rsiContainerRef} className="flex-[1] w-full relative min-h-0 overflow-hidden" />
          
          {/* Divider */}
          <div className="h-1 bg-[var(--color-premium-card)] border-y border-[var(--color-premium-border)] relative cursor-ns-resize group shrink-0">
             <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 flex items-center">
                <div className="w-8 h-1 rounded bg-[var(--color-premium-border)] group-hover:bg-[var(--color-premium-accent)]"></div>
             </div>
          </div>

          {/* Sub Chart Label (MACD) */}
          <div className="absolute bottom-[5%] left-4 z-10 text-xs font-semibold bg-[var(--color-premium-card)]/80 backdrop-blur-md px-1 rounded flex gap-2 pointer-events-none">
             <span>MACD 12 26 9</span>
             <span className="text-[#2962FF]">{latestMacd}</span>
             <span className="text-[#FF9800]">{latestSignal}</span>
             <span className="text-[#089981]">{latestHist}</span>
          </div>

          <div ref={macdContainerRef} className="flex-[1] w-full relative min-h-0 overflow-hidden" />
        </div>
      </div>

      {/* Resizer for Watchlist */}
      <div 
        className="w-1 cursor-col-resize bg-[var(--color-premium-border)] hover:bg-[var(--color-premium-accent)] transition-colors shrink-0 z-50"
        onMouseDown={startResizingWatchlist}
      />

      {/* Right Sidebar (Watchlist) */}
      <div style={{ width: watchlistWidth }} className="flex flex-col bg-[var(--color-premium-bg)] shrink-0">
        <div className="p-3 font-semibold text-sm border-b border-[var(--color-premium-border)] flex justify-between items-center">
          ウォッチリスト
          <button className="text-[var(--color-premium-muted)] hover:text-[var(--color-premium-text)]"><Settings size={14} /></button>
        </div>
        
        {/* Add Symbol Form */}
        <div className="p-2 border-b border-[var(--color-premium-border)] bg-[var(--color-premium-toolbar)]">
           <form onSubmit={handleAddSymbol} className="flex gap-2">
             <div className="relative flex-1">
                <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--color-premium-muted)]" />
                <input 
                  type="text" 
                  placeholder="シンボルを追加 (例: AAPL)" 
                  className="w-full bg-[var(--color-premium-card)] border border-[var(--color-premium-border)] rounded px-7 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--color-premium-accent)]"
                  value={newSymbol}
                  onChange={e => setNewSymbol(e.target.value)}
                />
             </div>
             <button type="submit" className="bg-[var(--color-premium-accent)] hover:opacity-90 text-white rounded p-1.5 flex items-center justify-center" title="追加">
                <Plus size={16} />
             </button>
           </form>
        </div>

        {/* Table Header */}
        <div className="grid grid-cols-[1fr_auto_auto_auto_24px] gap-2 px-3 py-2 text-[11px] text-[var(--color-premium-muted)] font-medium border-b border-[var(--color-premium-border)]">
          <div>シンボル</div>
          <div className="text-right w-12">現在値</div>
          <div className="text-right w-12">変動額</div>
          <div className="text-right w-12">変動率</div>
          <div></div>
        </div>

        {/* Watchlist Items */}
        <div className="flex-1 overflow-y-auto">
          {watchlist.map((stock) => (
            <div 
              key={stock.symbol} 
              onClick={() => setActiveSymbol(stock.symbol)}
              className={`grid grid-cols-[1fr_auto_auto_auto_24px] gap-2 px-3 py-2 text-sm cursor-pointer border-l-2 group ${activeSymbol === stock.symbol ? 'bg-[var(--color-premium-card)] border-[var(--color-premium-accent)]' : 'border-transparent hover:bg-[var(--color-premium-card)]'}`}
            >
              <div className="flex flex-col min-w-0 justify-center">
                <div className="flex items-center gap-1.5 font-semibold truncate">
                  <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${stock.isUp ? 'bg-[var(--color-premium-success)]' : 'bg-[var(--color-premium-danger)]'}`}></div>
                  <span className="truncate" title={stock.name || stock.symbol}>{stock.name || stock.symbol}</span>
                </div>
                <span className="text-[10px] text-[var(--color-premium-muted)] truncate pl-3" title={stock.symbol}>{stock.symbol}</span>
              </div>
              <div className="text-right w-12 flex items-center justify-end">{stock.price}</div>
              <div className={`text-right w-12 flex items-center justify-end ${stock.isUp ? 'text-[var(--color-premium-success)]' : 'text-[var(--color-premium-danger)]'}`}>{stock.change}</div>
              <div className={`text-right w-12 flex items-center justify-end ${stock.isUp ? 'text-[var(--color-premium-success)]' : 'text-[var(--color-premium-danger)]'}`}>{stock.percent}</div>
              <div className="flex items-center justify-center">
                 <button 
                   onClick={(e) => { e.stopPropagation(); setWatchlist(prev => prev.filter(s => s.symbol !== stock.symbol)); }}
                   className="opacity-0 group-hover:opacity-100 text-[var(--color-premium-muted)] hover:text-red-400 transition-opacity"
                   title="削除"
                 >
                   <Trash2 size={14} />
                 </button>
              </div>
            </div>
          ))}
        </div>

        {/* Selected Stock Details */}
        <div className="h-[250px] border-t border-[var(--color-premium-border)] p-4 flex flex-col shrink-0">
          <div className="flex items-center gap-2 font-bold text-lg mb-1">
             <span className="w-5 h-5 rounded bg-blue-600 text-white flex items-center justify-center text-[10px]">{activeSymbol[0] || 'S'}</span>
             {activeSymbol}
          </div>
          <div className="text-xs text-[var(--color-premium-muted)] mb-3 line-clamp-1">{activeStock.name || 'Loading...'}</div>
          
          <div className="flex items-end gap-2 mb-4">
             <span className="text-3xl font-bold text-[var(--color-premium-text)]">{currentPrice.toFixed(2)}</span>
             <span className={`text-sm font-medium pb-1 ${isUp ? 'text-[var(--color-premium-success)]' : 'text-[var(--color-premium-danger)]'}`}>
                 {change > 0 ? '+' : ''}{change.toFixed(2)} ({percent > 0 ? '+' : ''}{percent.toFixed(2)}%)
             </span>
          </div>

          <button className="w-full py-2 bg-[var(--color-premium-card)] hover:bg-[var(--color-premium-border)] border border-[var(--color-premium-border)] text-[var(--color-premium-text)] text-sm font-semibold rounded text-center mb-4 transition-colors glass-panel">
            ソーシャル・インサイト
          </button>
          
          <div className="text-sm font-semibold mb-2 text-[var(--color-premium-text)]">主要統計</div>
          <div className="flex justify-between text-xs text-[var(--color-premium-muted)] py-1 border-b border-[var(--color-premium-border)]">
            <span>出来高</span>
            <span className="text-[var(--color-premium-text)] font-medium">
               {chartData.length > 0 && activeStockData?.recent_history?.length > 0 ? (activeStockData.recent_history[activeStockData.recent_history.length - 1].volume / 1000000).toFixed(2) + 'M' : '-'}
            </span>
          </div>
          <div className="flex justify-between text-xs text-[var(--color-premium-muted)] py-1">
            <span>最新終値</span>
            <span className="text-[var(--color-premium-text)] font-medium">{latestClose}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
