
import React, { useEffect, useState } from 'react';
import { AreaChart, Area, Line, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine, ReferenceArea } from 'recharts';
import { MarketItem, Indicators, CandleData, Signal, Position } from '../types';
import { binanceService } from '../services/binanceService';

interface PriceChartProps {
  data: MarketItem | null;
  indicators: Indicators | null;
  signal: Signal | null;
  position: Position | undefined;
}

const TIMEFRAMES = ['1m', '5m', '15m', '1h'] as const;
type Timeframe = typeof TIMEFRAMES[number];

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-zinc-950/90 border border-zinc-800 p-3 text-xs font-mono shadow-2xl rounded-lg backdrop-blur-md z-50">
        <div className="text-zinc-500 mb-2 border-b border-zinc-800 pb-1">{new Date(data.time).toLocaleTimeString()}</div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1">
          <span className="text-zinc-400">Price:</span> <span className="text-white text-right font-bold">${data.close.toFixed(2)}</span>
          <span className="text-amber-400">EMA20:</span> <span className="text-right">{data.ema20?.toFixed(2)}</span>
          <span className="text-violet-400">EMA50:</span> <span className="text-right">{data.ema50?.toFixed(2)}</span>
        </div>
      </div>
    );
  }
  return null;
};

const PriceChart: React.FC<PriceChartProps> = ({ data, indicators, signal, position }) => {
  const [candles, setCandles] = useState<CandleData[]>([]);
  const [interval, setInterval] = useState<Timeframe>('15m');
  const [loading, setLoading] = useState(false);

  // Helper to get ms from interval
  const getIntervalMs = (int: Timeframe) => {
    const map: Record<string, number> = {
      '1m': 60 * 1000,
      '5m': 5 * 60 * 1000,
      '15m': 15 * 60 * 1000,
      '1h': 60 * 60 * 1000
    };
    return map[int];
  };

  // Fetch History on Symbol or Interval Change
  useEffect(() => {
    if (!data?.symbol) return;
    
    const loadHistory = async () => {
      setLoading(true);
      const klines = await binanceService.fetchKlines(data.symbol, interval, 150);
      
      const formatted: CandleData[] = klines.map(k => ({
        time: k[0],
        open: parseFloat(k[1]),
        high: parseFloat(k[2]),
        low: parseFloat(k[3]),
        close: parseFloat(k[4]),
      }));
      
      // Calculate basic EMAs for the visual chart
      let ema20 = formatted[0].close;
      let ema50 = formatted[0].close;
      const k20 = 2 / 21;
      const k50 = 2 / 51;

      const withIndicators = formatted.map(c => {
        ema20 = c.close * k20 + ema20 * (1 - k20);
        ema50 = c.close * k50 + ema50 * (1 - k50);
        return { ...c, ema20, ema50 };
      });

      setCandles(withIndicators);
      setLoading(false);
    };

    loadHistory();
  }, [data?.symbol, interval]);

  // Real-time Update Logic
  useEffect(() => {
    if (!data || candles.length === 0) return;

    setCandles(prev => {
      const lastCandle = prev[prev.length - 1];
      const currentPrice = data.price;
      const now = Date.now();
      const intervalMs = getIntervalMs(interval);
      
      const isNewCandle = now >= lastCandle.time + intervalMs;

      if (isNewCandle) {
        const prevEma20 = lastCandle.ema20 || lastCandle.close;
        const prevEma50 = lastCandle.ema50 || lastCandle.close;
        const k20 = 2 / 21;
        const k50 = 2 / 51;
        const newEma20 = currentPrice * k20 + prevEma20 * (1 - k20);
        const newEma50 = currentPrice * k50 + prevEma50 * (1 - k50);

        return [...prev.slice(1), { 
          time: lastCandle.time + intervalMs,
          open: currentPrice,
          high: currentPrice,
          low: currentPrice,
          close: currentPrice,
          ema20: newEma20,
          ema50: newEma50
        }];
      } else {
        const updated = {
          ...lastCandle,
          high: Math.max(lastCandle.high, currentPrice),
          low: Math.min(lastCandle.low, currentPrice),
          close: currentPrice,
        };
        return [...prev.slice(0, -1), updated];
      }
    });
  }, [data, interval]); 

  if (!data) return (
    <div className="w-full h-full bg-[#09090b] flex items-center justify-center">
      <div className="text-zinc-700 font-mono text-xs animate-pulse">CONNECTING TO FEED...</div>
    </div>
  );

  const isPositive = data.change >= 0;
  
  // Dynamic Y-Axis Domain with padding for ReferenceLines
  let minPrice = Math.min(...candles.map(c => c.low));
  let maxPrice = Math.max(...candles.map(c => c.high));
  
  // Expand domain if signal levels are outside current view
  if (signal) {
    minPrice = Math.min(minPrice, signal.plan.stopLoss, signal.plan.takeProfit);
    maxPrice = Math.max(maxPrice, signal.plan.stopLoss, signal.plan.takeProfit);
  }

  const padding = (maxPrice - minPrice) * 0.1;

  return (
    <div className="w-full h-full relative flex flex-col bg-[#09090b]">
      
      {/* Header & Controls Overlay */}
      <div className="absolute top-0 left-0 right-0 p-4 z-20 flex justify-between items-start pointer-events-none">
        
        {/* Info Group */}
        <div className="pointer-events-auto">
           <div className="flex items-baseline gap-3">
              <h2 className="text-3xl font-black text-white tracking-tighter shadow-black drop-shadow-lg">{data.symbol.replace('USDT','')}</h2>
              <span className={`text-xl font-mono font-bold ${isPositive ? 'text-emerald-400' : 'text-redeye-accent'} drop-shadow-md`}>
                ${data.price.toFixed(2)}
              </span>
           </div>
           <div className="flex items-center gap-2 mt-1">
             <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${isPositive ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                {data.change > 0 ? '+' : ''}{data.change.toFixed(2)}%
             </span>
             <span className="text-[10px] text-zinc-500 font-mono">24H VOL { (data.volume / 1000000).toFixed(1) }M</span>
           </div>
        </div>

        {/* Timeframe Selector */}
        <div className="pointer-events-auto flex bg-zinc-900/80 backdrop-blur rounded-lg border border-white/5 p-1 gap-1 shadow-xl">
          {TIMEFRAMES.map(tf => (
            <button
              key={tf}
              onClick={() => setInterval(tf)}
              className={`px-3 py-1 rounded text-[10px] font-bold transition-all ${
                interval === tf 
                  ? 'bg-zinc-700 text-white shadow-inner' 
                  : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              {tf.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Chart Area */}
      <div className="flex-1 w-full h-full pt-0">
        {loading ? (
             <div className="w-full h-full flex items-center justify-center">
                 <div className="w-6 h-6 border-2 border-zinc-700 border-t-zinc-300 rounded-full animate-spin"></div>
             </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={candles} margin={{ top: 80, right: 0, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={isPositive ? '#10b981' : '#ef4444'} stopOpacity={0.3}/>
                  <stop offset="95%" stopColor={isPositive ? '#10b981' : '#ef4444'} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f1f22" vertical={false} />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#52525b', strokeWidth: 1 }} isAnimationActive={false} />
              <YAxis 
                domain={[minPrice - padding, maxPrice + padding]} 
                orientation="right" 
                tick={{fontSize: 10, fill: '#52525b', fontFamily: 'monospace'}} 
                axisLine={false}
                tickLine={false}
                width={60}
                tickFormatter={(val) => val.toFixed(2)}
              />
              
              {/* EMA Lines */}
              <Line type="monotone" dataKey="ema20" stroke="#fbbf24" strokeWidth={1.5} dot={false} activeDot={false} isAnimationActive={false} strokeOpacity={0.7} />
              <Line type="monotone" dataKey="ema50" stroke="#8b5cf6" strokeWidth={1.5} dot={false} activeDot={false} isAnimationActive={false} strokeOpacity={0.7} />

              {/* AI SIGNAL VISUALIZATION */}
              {signal && signal.symbol === data.symbol && (
                <>
                   {/* Profit Zone (Entry to TP) */}
                   <ReferenceArea 
                      y1={signal.plan.entry} 
                      y2={signal.plan.takeProfit} 
                      fill="#10b981" 
                      fillOpacity={0.05} 
                   />
                   {/* Risk Zone (Entry to SL) */}
                   <ReferenceArea 
                      y1={signal.plan.entry} 
                      y2={signal.plan.stopLoss} 
                      fill="#ef4444" 
                      fillOpacity={0.05} 
                   />
                   
                   {/* Levels */}
                   <ReferenceLine 
                      y={signal.plan.entry} 
                      stroke="#3b82f6" 
                      strokeDasharray="3 3" 
                      label={{ value: 'AI ENTRY', fill: '#3b82f6', fontSize: 9, position: 'right' }} 
                   />
                   <ReferenceLine 
                      y={signal.plan.takeProfit} 
                      stroke="#10b981" 
                      strokeDasharray="3 3" 
                      label={{ value: 'AI TP', fill: '#10b981', fontSize: 9, position: 'right' }} 
                   />
                   <ReferenceLine 
                      y={signal.plan.stopLoss} 
                      stroke="#ef4444" 
                      strokeDasharray="3 3" 
                      label={{ value: 'AI SL', fill: '#ef4444', fontSize: 9, position: 'right' }} 
                   />
                </>
              )}

              {/* ACTIVE POSITION MARKER */}
              {position && (
                 <ReferenceLine 
                    y={position.entryPrice} 
                    stroke="#06b6d4" 
                    strokeWidth={2}
                    label={{ value: 'MY ENTRY', fill: '#06b6d4', fontSize: 10, position: 'insideLeft', fontWeight: 'bold' }} 
                 />
              )}

              {/* Price Area */}
              <Area 
                type="monotone" 
                dataKey="close" 
                stroke={isPositive ? '#10b981' : '#ef4444'} 
                strokeWidth={2}
                fillOpacity={1} 
                fill="url(#colorPrice)" 
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default PriceChart;
