
import React from 'react';
import { Signal } from '../types';

interface SignalPanelProps {
  signal: Signal | null;
  loading: boolean;
  onAnalyze: () => void;
}

const SignalPanel: React.FC<SignalPanelProps> = ({ signal, loading, onAnalyze }) => {
  const isBuy = signal?.plan.action === 'BUY';
  const isSell = signal?.plan.action === 'SELL';
  
  // Dynamic Holographic Styles
  const containerStyle = isBuy 
    ? 'border-emerald-500/20 bg-emerald-900/5' 
    : isSell 
      ? 'border-red-500/20 bg-red-900/5' 
      : 'border-zinc-800 bg-zinc-900/20';

  const textAccent = isBuy ? 'text-emerald-400' : isSell ? 'text-red-400' : 'text-zinc-400';

  return (
    <div className={`border rounded-lg p-4 flex flex-col font-mono relative overflow-hidden transition-colors duration-500 ${containerStyle}`}>
      {/* Header */}
      <div className="flex justify-between items-center mb-3 z-10">
        <h3 className="text-zinc-400 text-xs uppercase tracking-widest font-bold">Neural Net</h3>
        <button 
          onClick={onAnalyze}
          disabled={loading}
          className={`text-[9px] px-2 py-1 rounded border transition-all uppercase tracking-wider ${
            loading 
              ? 'border-zinc-800 text-zinc-600' 
              : 'border-zinc-700 text-zinc-300 hover:border-redeye-accent hover:text-redeye-accent hover:bg-redeye-accent/10'
          }`}
        >
          {loading ? 'SCANNING...' : 'SCAN MARKET'}
        </button>
      </div>

      <div className="flex-1 flex flex-col z-10 min-h-[140px]">
        {!signal && !loading && (
          <div className="flex-1 flex flex-col items-center justify-center text-zinc-700 space-y-2">
            <div className="w-8 h-8 border border-dashed border-zinc-700 rounded-full animate-[spin_10s_linear_infinite]"></div>
            <p className="text-[9px] uppercase tracking-widest">Awaiting Command</p>
          </div>
        )}

        {loading && (
          <div className="flex-1 flex flex-col items-center justify-center">
            <div className="w-full h-1 bg-zinc-900 rounded overflow-hidden mb-2">
                 <div className="h-full bg-redeye-accent animate-[scan_1s_ease-in-out_infinite] w-1/2 mx-auto"></div>
            </div>
            <div className="text-redeye-accent text-[9px] animate-pulse tracking-widest">ANALYZING PRICE ACTION</div>
          </div>
        )}

        {signal && !loading && (
          <div className="animate-in fade-in zoom-in-95 duration-300">
            {/* Main Decision */}
            <div className="flex justify-between items-end mb-3 border-b border-white/5 pb-2">
              <div>
                <div className="text-[9px] text-zinc-500 uppercase">Recommendation</div>
                <div className={`text-2xl font-black tracking-tight ${textAccent}`}>
                  {signal.plan.action}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-bold text-white">{signal.plan.confidence}%</div>
                <div className="text-[8px] text-zinc-500 uppercase">Confidence</div>
              </div>
            </div>

            {/* Targets */}
            <div className="flex justify-between gap-2 mb-3 text-center">
              <div className="flex-1 bg-black/20 rounded p-1">
                 <div className="text-[8px] text-zinc-500">ENTRY</div>
                 <div className="text-[10px] font-bold text-zinc-300">${signal.plan.entry}</div>
              </div>
              <div className="flex-1 bg-emerald-900/10 border border-emerald-900/20 rounded p-1">
                 <div className="text-[8px] text-emerald-500/70">TARGET</div>
                 <div className="text-[10px] font-bold text-emerald-400">${signal.plan.takeProfit}</div>
              </div>
              <div className="flex-1 bg-red-900/10 border border-red-900/20 rounded p-1">
                 <div className="text-[8px] text-red-500/70">STOP</div>
                 <div className="text-[10px] font-bold text-red-400">${signal.plan.stopLoss}</div>
              </div>
            </div>

            {/* AI Note */}
            <p className="text-[10px] text-zinc-400 italic leading-relaxed border-l-2 border-zinc-800 pl-2">
              "{signal.plan.reasoning}"
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default SignalPanel;
