
import React, { useEffect, useState, useRef } from 'react';
import { binanceService } from './services/binanceService';
import { analyzeMarket } from './services/geminiService';
import { monitorPosition, formatPositionLog, getPositionAction } from './services/positionManager';
import { MarketItem, Position, Signal, Indicators, LogEntry } from './types';
import { calculateIndicators } from './utils/indicators';
import PriceChart from './components/PriceChart';
import OrderEntry from './components/OrderEntry';
import SignalPanel from './components/SignalPanel';
import MarketSidebar from './components/MarketSidebar';
import AILogPanel from './components/AILogPanel';
import PositionStatusDisplay from './components/PositionStatusDisplay';

type MobileTab = 'chart' | 'trade' | 'positions' | 'logs';

const App: React.FC = () => {
  // State
  const [marketData, setMarketData] = useState<Record<string, MarketItem>>({});
  const [selectedSymbol, setSelectedSymbol] = useState<string>('BTCUSDT');
  const [balance, setBalance] = useState(5000);
  const [positions, setPositions] = useState<Position[]>([]);
  const [signal, setSignal] = useState<Signal | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  
  // AI Position Manager State
  const [positionStatus, setPositionStatus] = useState<{
    message: string;
    status: 'keeping' | 'winning' | 'warning' | 'take_profit' | 'critical';
    confidence: number;
    pnlPercent: number;
  }>({ message: '', status: 'keeping', confidence: 0, pnlPercent: 0 });
  
  // UI State
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('chart');
  const [showAIGuard, setShowAIGuard] = useState(false);
  
  // Technical State
  const [indicators, setIndicators] = useState<Indicators | null>(null);

  // Refs for tracking without re-renders
  const lastLogTime = useRef<Record<string, number>>({});
  const monitorTick = useRef<number>(0);

  // Derived
  const selectedToken = marketData[selectedSymbol] || null;
  const activePosition = positions.find(p => p.symbol === selectedSymbol);
  
  const equity = balance + positions.reduce((acc, pos) => {
     const currentPrice = marketData[pos.symbol]?.price || pos.entryPrice;
     const diff = pos.type === 'LONG' ? currentPrice - pos.entryPrice : pos.entryPrice - currentPrice;
     return acc + (diff / pos.entryPrice) * pos.size;
  }, 0);

  // Helper: Add Log with Color Support
  const addLog = (message: string, type: 'info' | 'success' | 'warning' | 'error' | 'profit' | 'loss' | 'alert' = 'info', color?: 'white' | 'green' | 'yellow' | 'red') => {
    // Auto-assign color based on type if not explicitly provided
    let assignedColor = color;
    if (!assignedColor) {
      switch(type) {
        case 'success': case 'profit': assignedColor = 'green'; break;
        case 'error': case 'loss': assignedColor = 'red'; break;
        case 'warning': case 'alert': assignedColor = 'yellow'; break;
        case 'info': default: assignedColor = 'white'; break;
      }
    }

    const newLog: LogEntry = {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: Date.now(),
      message,
      type,
      color: assignedColor
    };
    setLogs(prev => [...prev.slice(-99), newLog]); 
  };

  // Helper: Throttle logs per key
  const shouldLog = (key: string, delay: number = 5000) => {
    const now = Date.now();
    if (!lastLogTime.current[key] || now - lastLogTime.current[key] > delay) {
      lastLogTime.current[key] = now;
      return true;
    }
    return false;
  };

  // Effects
  useEffect(() => {
    binanceService.connect();
    const unsubscribe = binanceService.subscribe((data) => {
      setMarketData(prev => {
        const next = { ...prev };
        data.forEach(item => {
          next[item.symbol] = item;
        });
        return next;
      });
      setLoading(false);
    });

    addLog('RedEye System v3.2 Pro. Real-time Market Access Established.', 'info');

    return () => {
      unsubscribe();
      binanceService.disconnect();
    };
  }, []);

  // Update Title
  useEffect(() => {
    if (selectedToken) {
      document.title = `${selectedToken.price.toFixed(2)} | ${selectedToken.symbol} | RedEye`;
    }
  }, [selectedToken]);

  // Fetch Klines and Calc Indicators when Symbol changes
  useEffect(() => {
    const loadTechnicalData = async () => {
      setIndicators(null);
      setSignal(null);
      
      const klines = await binanceService.fetchKlines(selectedSymbol);
      if (klines.length > 0) {
        const calculated = calculateIndicators(klines);
        setIndicators(calculated);
        if (shouldLog(`load-${selectedSymbol}`, 60000)) {
           // Pro Trader Initial Assessment Log
           const trend = calculated?.ema20 > calculated?.ema50 ? 'BULLISH' : 'BEARISH';
           const vol = calculated?.adx > 25 ? 'STRONG' : 'WEAK';
           addLog(`CONTEXT: ${selectedSymbol} in ${trend} trend. ADX: ${calculated?.adx.toFixed(0)} (${vol}). Waiting for entry setup...`, 'info');
        }
      }
    };
    loadTechnicalData();
  }, [selectedSymbol]);

  // ---------------------------------------------------------------------------
  // AI ACTIVE MONITORING & NARRATIVE ENGINE
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const interval = setInterval(() => {
      monitorTick.current += 1;
      
      if (positions.length === 0) {
        // Idle heartbeat / Watchdog
        if (monitorTick.current % 10 === 0 && selectedToken && indicators) { 
           // Analyzing order flow simulation on current symbol
           const rsiState = indicators.rsi > 70 ? "Overbought" : indicators.rsi < 30 ? "Oversold" : "Neutral";
           if (rsiState !== "Neutral" && shouldLog('idle-rsi', 20000)) {
             addLog(`📍 OBSERVATION: ${selectedSymbol} RSI is ${rsiState} (${indicators.rsi.toFixed(1)}). Watch for reversal.`, 'warning', 'yellow');
           }
        }
        return;
      }

      setPositions(currentPositions => {
        return currentPositions.map(pos => {
          const currentPrice = marketData[pos.symbol]?.price;
          if (!currentPrice) return pos;

          // Calc PnL (ROE)
          const rawDiff = pos.type === 'LONG' ? (currentPrice - pos.entryPrice) : (pos.entryPrice - currentPrice);
          const pnlPctRaw = (rawDiff / pos.entryPrice) * 100;
          const roe = pnlPctRaw * pos.leverage;
          const pnlUSDT = (rawDiff * pos.size) / pos.entryPrice;

          let updatedPos = { ...pos };
          const peak = pos.peakPnL || -100;
          const distToSL = signal ? Math.abs(currentPrice - signal.plan.stopLoss) : 0;
          const distToTP = signal ? Math.abs(signal.plan.takeProfit - currentPrice) : 0;
          
          // 1. UPDATE PEAK & REAL-TIME MONITORING
          if (roe > peak) {
            updatedPos.peakPnL = roe;
            // Celebration for new highs with colored output
            if (roe > 10 && Math.floor(roe / 10) > Math.floor(peak / 10)) {
                 addLog(`[${pos.symbol}] 🚀 +${roe.toFixed(2)}% ROE | Entry $${pos.entryPrice.toFixed(2)} → Current $${currentPrice.toFixed(2)} | PnL: $${pnlUSDT.toFixed(2)}`, 'profit', 'green');
            }
          }
          
          // Real-time status every tick (but controlled logging)
          if (shouldLog(`${pos.id}-status`, 3000)) {
              const status = roe > 0 ? '📈 WINNING' : '📉 LOSING';
              const indicator = roe > 5 ? '✅' : roe > 0 ? '⚪' : roe > -2 ? '⚠️' : '❌';
              addLog(`[${pos.symbol}] ${indicator} ${status} | ROE: ${roe.toFixed(2)}% | $${pnlUSDT.toFixed(2)} | SL: ${distToSL.toFixed(2)} away | TP: ${distToTP.toFixed(2)} away`, 'alert', roe > 0 ? 'green' : roe > -2 ? 'yellow' : 'red');
          }

          // ============ SMART AI POSITION MANAGER ============
          if (signal && indicators && pos.symbol === selectedSymbol) {
            try {
              const monitor = monitorPosition(pos, currentPrice, signal, indicators, balance);
              
              // Update UI state for position status display
              setPositionStatus({
                message: monitor.message || 'Keeping position',
                status: monitor.status,
                confidence: monitor.confidence,
                pnlPercent: monitor.pnlPercent
              });
              
              // Log smart recommendation (max 3 words)
              if (shouldLog(`${pos.id}-ai-decision`, 5000)) {
                const actionColor = monitor.status === 'take_profit' ? 'green' : monitor.status === 'warning' ? 'yellow' : monitor.status === 'critical' ? 'red' : 'white';
                addLog(`🤖 ${monitor.message}`, 'alert', actionColor);
                
                // Additional insight
                if (monitor.status === 'critical') {
                  addLog(`⚠️ CRITICAL: Exit immediately - price at SL zone!`, 'error', 'red');
                } else if (monitor.status === 'take_profit') {
                  addLog(`💰 TARGET LOCKED: +${monitor.pnlPercent.toFixed(2)}% profit. Bank it!`, 'profit', 'green');
                } else if (monitor.status === 'warning' && monitor.confidence > 75) {
                  addLog(`🟡 REVERSAL RISK: Consider scaling out 50%.`, 'warning', 'yellow');
                }
              }
              
              // Auto-exit decisions
              const action = getPositionAction(monitor);
              updatedPos.lowPnL = monitor.pnlPercent;
            } catch (error) {
              console.error('Error in position monitor:', error);
            }
          }

          // 2. PROFIT PROTECTION (Trailing Stop Logic)
          let stopTrigger = false;
          let stopReason = "";

          if (peak > 30) {
              if (roe < peak - 7) { stopTrigger = true; stopReason = "Trend Exhaustion (High Profit)"; }
          } else if (peak > 15) {
              if (roe < peak - 4) { stopTrigger = true; stopReason = "Momentum Fading"; }
          } else if (peak > 5) {
              if (roe < 1) { stopTrigger = true; stopReason = "Protecting Entry (Breakeven)"; }
          }

          if (stopTrigger) {
              if (shouldLog(`${pos.id}-trail`, 5000)) {
                  addLog(`[${pos.symbol}] 💰 TAKE PROFIT: ${stopReason} | Bank +${roe.toFixed(2)}% ROE now. $${pnlUSDT.toFixed(2)} profit locked.`, 'profit', 'green');
              }
          }

          // 3. RISK MANAGEMENT (Smart Stop)
          if (roe < -2.0) {
             // Only if we have indicators for this symbol (simplification for active view)
             if (indicators && pos.symbol === selectedSymbol) {
                 const isLong = pos.type === 'LONG';
                 // Break of Market Structure Check
                 const brokenStructure = isLong 
                    ? currentPrice < indicators.ema50 
                    : currentPrice > indicators.ema50;
                 
                 if (brokenStructure && shouldLog(`${pos.id}-structure`, 10000)) {
                     addLog(`[${pos.symbol}] 🚨 STRUCTURE BREAK: Price broke EMA50. Thesis invalidated. -${roe.toFixed(2)}% | EXIT RECOMMENDED.`, 'loss', 'red');
                 }
             }
          }

          if (roe < -6) {
             if (shouldLog(`${pos.id}-hardstop`, 10000)) {
                addLog(`[${pos.symbol}] 🛑 HARD STOP HIT: -${Math.abs(roe).toFixed(2)}% ROE | $${Math.abs(pnlUSDT).toFixed(2)} loss. Cut now. Live to trade again.`, 'loss', 'red');
             }
          }

          // 4. PRO TRADER NARRATIVE (The "Voice" of the AI)
          // Every ~8 seconds per position, give a technical update
          if (shouldLog(`${pos.id}-voice`, 8000) && indicators && pos.symbol === selectedSymbol) {
              const isLong = pos.type === 'LONG';
              const distToEMA20 = ((currentPrice - indicators.ema20) / indicators.ema20) * 100;
              
              if (Math.abs(roe) < 1) {
                  // Entry Hover
                  addLog(`[${pos.symbol}] 🎯 TESTING ENTRY. Price hovering. Watching volume confirmation...`, 'info', 'white');
              } else if (roe > 5) {
                  // In Profit - Check Trend Strength
                  if (indicators.adx > 25) {
                      addLog(`[${pos.symbol}] TREND STRENGTHENING (ADX ${indicators.adx.toFixed(0)}). Let winners run.`, 'success');
                  } else {
                      addLog(`[${pos.symbol}] CHOPPY ACTION. Be ready to scalp out if volume drops.`, 'warning');
                  }
              } else if (roe < -1) {
                  // In Drawdown - Check Support
                  if (isLong && currentPrice > indicators.bollinger.lower) {
                       addLog(`[${pos.symbol}] DRAWDOWN. Still inside Bollinger bands. Watching for support bounce.`, 'warning');
                  }
              }
          }

          return updatedPos;
        });
      });

    }, 1000); 

    return () => clearInterval(interval);
  }, [marketData, indicators, selectedSymbol]);


  // Actions
  const handleAnalyze = async () => {
    if (!selectedToken || analyzing) return;
    setAnalyzing(true);
    addLog(`🔍 DEEP SCAN INITIATED: ${selectedToken.symbol}`, 'info', 'white');
    
    const result = await analyzeMarket(selectedToken, indicators, balance);
    setSignal(result);
    setAnalyzing(false);
    
    // Log confluence & analysis metrics
    if (result.plan.confluenceScore !== undefined) {
      addLog(`📊 Confluence Score: ${result.plan.confluenceScore}/5 | Volume: ${result.analysisData?.volumeConfirmed ? '✅' : '❌'} | Divergence: ${result.analysisData?.divergenceDetected ? '⚠️' : '✓'}`, 'info');
    }
    
    // Detailed Result Log with colors
    if (result.plan.action !== 'HOLD') {
        const emoji = result.plan.action === 'BUY' ? '📈' : '📉';
        addLog(`${emoji} SIGNAL: ${result.plan.action} ${selectedToken.symbol} @ $${result.plan.entry.toFixed(2)}`, result.plan.action === 'BUY' ? 'success' : 'error');
        addLog(`💡 Strategy: ${result.plan.reasoning}`, 'info');
        addLog(`⚙️  Risk Setup: Entry $${result.plan.entry.toFixed(2)} | SL $${result.plan.stopLoss.toFixed(2)} | TP $${result.plan.takeProfit.toFixed(2)}`, 'alert', 'yellow');
        addLog(`📍 R:R: ${result.plan.riskReward} | Confidence: ${result.plan.confidence}% | Risk: ${result.plan.riskPercent}% | Size: $${result.plan.positionSize?.toFixed(2) || 'N/A'}`, 'info');
        addLog(`⏱️  Timeframe: ${result.plan.timeframe}`, 'info');
    } else {
        addLog(`⏸️  HOLD - ${result.plan.reasoning}`, 'warning', 'yellow');
    }
  };

  const placeOrder = (type: 'LONG' | 'SHORT', size: number, leverage: number) => {
    if (!selectedToken) return;
    
    const margin = size / leverage;
    if (margin > balance) {
        addLog(`REJECTED: Insufficient Margin. Req: $${margin.toFixed(2)}`, 'error');
        return;
    }

    setBalance(prev => prev - margin);

    const newPosition: Position = {
      id: Math.random().toString(36).substr(2, 9),
      symbol: selectedToken.symbol,
      entryPrice: selectedToken.price,
      size, 
      type,
      leverage,
      timestamp: Date.now(),
      peakPnL: -0.2 // Start slightly negative due to spread
    };

    setPositions(prev => [newPosition, ...prev]);
    addLog(`EXECUTED ${type} ${selectedToken.symbol} x${leverage} | Entry: $${selectedToken.price}`, 'success');
  };

  const closePosition = (id: string) => {
    const pos = positions.find(p => p.id === id);
    if (!pos) return;

    const currentPrice = marketData[pos.symbol]?.price || pos.entryPrice;
    
    let pnlPercentage = 0;
    if (pos.type === 'LONG') {
      pnlPercentage = (currentPrice - pos.entryPrice) / pos.entryPrice;
    } else {
      pnlPercentage = (pos.entryPrice - currentPrice) / pos.entryPrice;
    }

    const pnl = pnlPercentage * pos.size;
    const margin = pos.size / pos.leverage;

    setBalance(prev => prev + margin + pnl);
    setPositions(prev => prev.filter(p => p.id !== id));
    
    addLog(`CLOSED ${pos.symbol}. PnL: ${pnl >= 0 ? '+' : ''}${pnl.toFixed(2)} USDT`, pnl >= 0 ? 'success' : 'error');
  };

  const getPnl = (pos: Position) => {
    const currentPrice = marketData[pos.symbol]?.price;
    if (!currentPrice) return 0;
    const diff = pos.type === 'LONG' ? currentPrice - pos.entryPrice : pos.entryPrice - currentPrice;
    return (diff / pos.entryPrice) * pos.size;
  };

  // Positions Table Component (Reusable)
  const PositionsTable = () => (
    <div className="flex-1 min-h-[250px] bg-zinc-950/50 flex flex-col h-full">
         <div className="px-4 py-2 border-b border-white/5 flex justify-between items-center bg-zinc-900/30">
           <h3 className="text-zinc-400 text-xs uppercase tracking-widest font-bold flex items-center gap-2">
             <span className="w-1 h-1 bg-zinc-500 rounded-full"></span>
             Active Positions
           </h3>
           <span className="text-[10px] text-zinc-500 font-mono">{positions.length} OPEN</span>
         </div>
         
         <div className="overflow-auto custom-scrollbar flex-1">
          {positions.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-zinc-700 space-y-2 opacity-60">
                   <div className="font-mono text-sm">NO ACTIVE TRADES</div>
                   <div className="text-[10px] uppercase tracking-widest">AI monitoring standby</div>
              </div>
          ) : (
              <table className="w-full text-left text-xs font-mono">
                  <thead className="sticky top-0 bg-zinc-900 z-10 text-zinc-500">
                      <tr>
                          <th className="px-4 py-2 font-medium border-b border-white/5">Contract</th>
                          <th className="px-4 py-2 font-medium border-b border-white/5">PnL</th>
                          <th className="px-4 py-2 font-medium border-b border-white/5 text-right">Action</th>
                      </tr>
                  </thead>
                  <tbody>
                  {positions.map(pos => {
                      const pnl = getPnl(pos);
                      const currentPrice = marketData[pos.symbol]?.price || pos.entryPrice;
                      const margin = pos.size / pos.leverage;
                      const roe = (pnl / margin) * 100;
                      return (
                          <tr key={pos.id} className="border-b border-white/5 hover:bg-white/5 transition-colors group">
                              <td className="px-4 py-3">
                                  <div className="flex items-center gap-2">
                                    <span className={`w-1 h-8 rounded-sm ${pos.type === 'LONG' ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
                                    <div>
                                      <div className="font-bold text-white">{pos.symbol.replace('USDT','')}</div>
                                      <div className={`text-[9px] font-bold ${pos.type === 'LONG' ? 'text-emerald-500' : 'text-red-500'}`}>{pos.type} {pos.leverage}x</div>
                                    </div>
                                  </div>
                              </td>
                              <td className="px-4 py-3">
                                  <div className={`font-bold ${pnl >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                                    {pnl > 0 ? '+' : ''}{pnl.toFixed(2)}
                                  </div>
                                  <div className={`text-[10px] ${roe >= 0 ? 'text-emerald-500/70' : 'text-red-500/70'}`}>
                                    {roe > 0 ? '+' : ''}{roe.toFixed(1)}%
                                  </div>
                              </td>
                              <td className="px-4 py-3 text-right">
                                  <button 
                                      onClick={() => closePosition(pos.id)}
                                      className="text-[10px] uppercase font-bold bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded"
                                  >
                                      Close
                                  </button>
                              </td>
                          </tr>
                      );
                  })}
                  </tbody>
              </table>
          )}
         </div>
    </div>
  );

  return (
    <div className="h-screen bg-black text-zinc-300 font-sans flex overflow-hidden selection:bg-redeye-accent selection:text-white">
      
      {/* 1. SIDEBAR / DRAWER */}
      <MarketSidebar 
        marketData={marketData} 
        selectedSymbol={selectedSymbol} 
        onSelect={(sym) => { setSelectedSymbol(sym); setMobileTab('chart'); }}
        loading={loading}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      {/* 2. MAIN WORKSPACE */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Header */}
        <header className="h-14 border-b border-white/5 bg-zinc-900/50 backdrop-blur-sm flex items-center px-4 justify-between shrink-0 z-20">
          <div className="flex gap-4 items-center">
            {/* Mobile Menu Toggle */}
            <button onClick={() => setIsSidebarOpen(true)} className="lg:hidden text-zinc-400 hover:text-white p-1">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>

            <div className="flex flex-col">
              <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest hidden sm:inline">Balance</span>
              <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest sm:hidden">Bal</span>
              <span className="font-mono text-base sm:text-lg font-bold text-white tracking-tight">
                  ${balance.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="h-8 w-px bg-white/10 hidden sm:block"></div>
            <div className="flex flex-col">
              <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest hidden sm:inline">Equity</span>
              <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest sm:hidden">Eq</span>
              <span className={`font-mono text-base sm:text-lg font-bold tracking-tight ${equity >= 3500 ? 'text-emerald-400' : 'text-redeye-accent'}`}>
                ${equity.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>
          <button 
            onClick={() => setShowAIGuard(!showAIGuard)}
            className="flex items-center gap-2 bg-emerald-900/30 hover:bg-emerald-900/50 px-3 py-1.5 rounded-lg border border-emerald-600/50 hover:border-emerald-500 transition-all cursor-pointer"
          >
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981] animate-pulse"></div>
            <span className="text-[9px] font-bold text-emerald-400 tracking-wider hidden sm:inline">AI TARGET</span>
            <span className="text-[9px] font-bold text-emerald-400 tracking-wider sm:hidden">AI</span>
          </button>
        </header>

        {/* AI Guard Popup Modal */}
        {showAIGuard && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-black border-2 border-redeye-accent rounded-xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto space-y-4 shadow-2xl shadow-redeye-accent/20">
              <div className="text-center space-y-2 pb-4 border-b border-redeye-accent/30">
                <div className="text-4xl mb-2">🤖</div>
                <h2 className="text-xl font-black text-redeye-accent uppercase tracking-wider">AI GUARD ACTIVE</h2>
                <div className="flex items-center justify-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-redeye-accent shadow-[0_0_8px_#ff1744] animate-pulse"></div>
                  <span className="text-sm text-redeye-accent/80">System Online</span>
                </div>
              </div>

              {/* Active Position Status */}
              {activePosition && selectedToken && (
                <div className="bg-black/50 border border-redeye-accent/40 rounded-lg p-4">
                  <div className="text-sm font-bold text-redeye-accent mb-3">📊 Active Position</div>
                  <PositionStatusDisplay
                    position={activePosition}
                    currentPrice={selectedToken.price}
                    signal={signal}
                    pnlPercent={positionStatus.pnlPercent}
                    message={positionStatus.message}
                    status={positionStatus.status}
                    confidence={positionStatus.confidence}
                  />
                </div>
              )}

              <div className="bg-black/50 border border-redeye-accent/40 rounded-lg p-4 space-y-2">
                <div className="text-sm font-bold text-redeye-accent mb-2 uppercase tracking-wider">System Features</div>
                <div className="text-[12px] text-zinc-300 space-y-2">
                  <p><span className="text-redeye-accent font-bold">▸</span> <span className="font-bold">Real-time monitoring:</span> Active on all positions</p>
                  <p><span className="text-redeye-accent font-bold">▸</span> <span className="font-bold">Smart decisions:</span> Scalp-optimized for 1-min trading</p>
                  <p><span className="text-redeye-accent font-bold">▸</span> <span className="font-bold">AI recommendations:</span> Every 5 seconds per position</p>
                  <p><span className="text-redeye-accent font-bold">▸</span> <span className="font-bold">Risk management:</span> Auto-SL & aggressive exits</p>
                </div>
              </div>

              <div className="bg-gradient-to-r from-redeye-accent/10 to-redeye-accent/5 border border-redeye-accent/40 rounded-lg p-4 text-center">
                <div className="text-[11px] text-zinc-400 uppercase tracking-wider mb-2 font-bold">Positions Being Monitored</div>
                <div className="text-3xl font-black text-redeye-accent">{positions.length}</div>
              </div>

              <button
                onClick={() => setShowAIGuard(false)}
                className="w-full bg-redeye-accent hover:bg-red-600 text-black font-bold py-2 rounded-lg transition-all uppercase text-[11px] tracking-wider shadow-lg shadow-redeye-accent/30"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* Content Area */}
        <main className="flex-1 flex flex-col overflow-hidden relative pb-16 lg:pb-0">
          
          {/* DESKTOP LAYOUT (Grid) */}
          <div className="hidden lg:grid grid-cols-12 gap-0 h-full">
            {/* Center: Chart & Positions */}
            <div className="col-span-9 flex flex-col border-r border-white/5 bg-[#09090b]">
              <div className="flex-[2] min-h-0 border-b border-white/5 relative">
                 <PriceChart 
                    data={selectedToken} 
                    indicators={indicators} 
                    signal={signal && signal.symbol === selectedSymbol ? signal : null}
                    position={activePosition}
                 />
              </div>
              <PositionsTable />
            </div>

            {/* Right: Controls & Logs */}
            <div className="col-span-3 flex flex-col bg-zinc-900/20 backdrop-blur-md overflow-hidden">
               <div className="flex-none p-4 border-b border-white/5">
                   <OrderEntry selectedToken={selectedToken} balance={balance} onPlaceOrder={placeOrder} />
               </div>
               <div className="flex-none p-4 border-b border-white/5">
                   <SignalPanel signal={signal} loading={analyzing} onAnalyze={handleAnalyze} />
               </div>
               <div className="flex-1 min-h-0 bg-zinc-950">
                   <AILogPanel logs={logs} />
               </div>
            </div>
          </div>

          {/* MOBILE LAYOUT (Tabs) */}
          <div className="lg:hidden h-full flex flex-col">
            {mobileTab === 'chart' && (
              <div className="h-full w-full">
                <PriceChart 
                    data={selectedToken} 
                    indicators={indicators} 
                    signal={signal && signal.symbol === selectedSymbol ? signal : null}
                    position={activePosition}
                 />
              </div>
            )}

            {mobileTab === 'trade' && (
              <div className="h-full overflow-y-auto p-4 space-y-4">
                 <SignalPanel signal={signal} loading={analyzing} onAnalyze={handleAnalyze} />
                 <div className="bg-zinc-900/20 p-4 rounded-lg border border-white/5">
                    <OrderEntry selectedToken={selectedToken} balance={balance} onPlaceOrder={placeOrder} />
                 </div>
              </div>
            )}

            {mobileTab === 'positions' && (
              <PositionsTable />
            )}

            {mobileTab === 'logs' && (
              <AILogPanel logs={logs} />
            )}
          </div>
          
        </main>

        {/* MOBILE BOTTOM NAVIGATION */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 h-16 bg-zinc-950 border-t border-white/5 flex justify-around items-center z-40 pb-safe">
            <button 
              onClick={() => setMobileTab('chart')}
              className={`flex flex-col items-center gap-1 p-2 ${mobileTab === 'chart' ? 'text-redeye-accent' : 'text-zinc-500'}`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" /></svg>
              <span className="text-[10px] font-bold">CHART</span>
            </button>

            <button 
              onClick={() => setMobileTab('trade')}
              className={`flex flex-col items-center gap-1 p-2 ${mobileTab === 'trade' ? 'text-redeye-accent' : 'text-zinc-500'}`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
              <span className="text-[10px] font-bold">TRADE</span>
            </button>

            <button 
              onClick={() => setMobileTab('positions')}
              className={`flex flex-col items-center gap-1 p-2 ${mobileTab === 'positions' ? 'text-redeye-accent' : 'text-zinc-500'}`}
            >
              <div className="relative">
                 <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                 {positions.length > 0 && <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 rounded-full border border-black text-[8px] flex items-center justify-center text-black font-bold">{positions.length}</span>}
              </div>
              <span className="text-[10px] font-bold">POS</span>
            </button>

            <button 
              onClick={() => setMobileTab('logs')}
              className={`flex flex-col items-center gap-1 p-2 ${mobileTab === 'logs' ? 'text-redeye-accent' : 'text-zinc-500'}`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
              <span className="text-[10px] font-bold">LOGS</span>
            </button>
        </nav>
      </div>
    </div>
  );
};

export default App;
