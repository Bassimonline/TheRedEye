import React, { useState } from 'react';
import { Position, Signal } from '../types';

interface PositionStatusDisplayProps {
  position: Position | undefined;
  currentPrice: number | undefined;
  signal: Signal | null;
  pnlPercent: number;
  message: string;
  status: 'keeping' | 'winning' | 'warning' | 'take_profit' | 'critical';
  confidence: number;
}

const PositionStatusDisplay: React.FC<PositionStatusDisplayProps> = ({
  position,
  currentPrice,
  signal,
  pnlPercent,
  message,
  status,
  confidence
}) => {
  const [showDetails, setShowDetails] = useState(false);
  if (!position || !currentPrice) {
    return (
      <div className="font-mono text-[10px] text-zinc-500 p-2 text-center">
        No active position
      </div>
    );
  }

  // If no signal yet, show basic position info
  if (!signal) {
    const typeEmoji = position.type === 'LONG' ? '📈' : '📉';
    const pnlColor = pnlPercent >= 0 ? 'text-emerald-400' : 'text-red-400';
    
    return (
      <div className="bg-zinc-800/40 border border-zinc-600 rounded-lg p-4 space-y-3">
        <div className="text-center text-zinc-400 text-sm font-bold">📊 Waiting for signal...</div>
        <div className="grid grid-cols-3 gap-2 text-[11px] bg-black/20 p-2 rounded">
          <div className="text-center">
            <span className="text-zinc-500 block text-[9px] mb-0.5">Entry</span>
            <span className="text-zinc-200 font-mono font-bold">${position.entryPrice.toFixed(2)}</span>
          </div>
          <div className="text-center">
            <span className="text-zinc-500 block text-[9px] mb-0.5">Current</span>
            <span className="text-zinc-200 font-mono font-bold">${currentPrice.toFixed(2)}</span>
          </div>
          <div className="text-center">
            <span className="text-zinc-500 block text-[9px] mb-0.5">PnL</span>
            <span className={`font-mono font-bold ${pnlColor}`}>{pnlPercent > 0 ? '+' : ''}{pnlPercent.toFixed(2)}%</span>
          </div>
        </div>
        <div className="flex items-center justify-center gap-2 bg-zinc-800/30 p-2 rounded">
          <span className="text-xl">{typeEmoji}</span>
          <span className="text-xs font-bold text-zinc-300">{position.type === 'LONG' ? 'LONG POSITION' : 'SHORT POSITION'}</span>
          <span className="text-xl">{typeEmoji}</span>
        </div>
      </div>
    );
  }

  // Status styling
  const statusConfig = {
    keeping: { bg: 'bg-zinc-800/40', border: 'border-zinc-600', text: 'text-zinc-300', emoji: '⚪', msgBg: 'bg-zinc-900/60' },
    winning: { bg: 'bg-green-900/20', border: 'border-green-700', text: 'text-green-400', emoji: '🟢', msgBg: 'bg-green-900/50' },
    warning: { bg: 'bg-yellow-900/20', border: 'border-yellow-700', text: 'text-yellow-400', emoji: '🟡', msgBg: 'bg-yellow-900/50' },
    take_profit: { bg: 'bg-emerald-900/20', border: 'border-emerald-700', text: 'text-emerald-400', emoji: '💰', msgBg: 'bg-emerald-900/60' },
    critical: { bg: 'bg-red-900/20', border: 'border-red-700', text: 'text-red-400', emoji: '🔴', msgBg: 'bg-red-900/60' }
  };

  const config = statusConfig[status];
  const pnlColor = pnlPercent >= 0 ? 'text-emerald-400' : 'text-red-400';
  const typeEmoji = position.type === 'LONG' ? '📈' : '📉';

  return (
    <div className={`${config.bg} border ${config.border} rounded-lg p-4 space-y-3`}>
      
      {/* BIG AI MESSAGE BOX - PROMINENT */}
      <div className={`${config.msgBg} border ${config.border} rounded-lg p-4 text-center`}>
        <div className={`text-2xl font-black ${config.text} uppercase tracking-wider drop-shadow-lg`}>
          {config.emoji} {message} {config.emoji}
        </div>
        <div className={`text-[11px] font-bold ${config.text} mt-1 opacity-75`}>
          Confidence: {confidence}%
        </div>
      </div>

      {/* Quick Stats Row */}
      <div className="grid grid-cols-3 gap-2 text-[11px] bg-black/20 p-2 rounded">
        <div className="text-center">
          <span className="text-zinc-500 block text-[9px] mb-0.5">Entry</span>
          <span className="text-zinc-200 font-mono font-bold">${position.entryPrice.toFixed(2)}</span>
        </div>
        <div className="text-center">
          <span className="text-zinc-500 block text-[9px] mb-0.5">Current</span>
          <span className="text-zinc-200 font-mono font-bold">${currentPrice.toFixed(2)}</span>
        </div>
        <div className="text-center">
          <span className="text-zinc-500 block text-[9px] mb-0.5">PnL</span>
          <span className={`font-mono font-bold ${pnlColor}`}>{pnlPercent > 0 ? '+' : ''}{pnlPercent.toFixed(2)}%</span>
        </div>
      </div>

      {/* Position Type */}
      <div className="flex items-center justify-center gap-2 bg-zinc-800/30 p-2 rounded">
        <span className="text-xl">{typeEmoji}</span>
        <span className="text-xs font-bold text-zinc-300">{position.type === 'LONG' ? 'LONG POSITION' : 'SHORT POSITION'}</span>
        <span className="text-xl">{typeEmoji}</span>
      </div>

      {/* Toggle Details Button & Footer */}
      <div className="border-t border-zinc-600 pt-2 space-y-2">
        <button
          onClick={() => setShowDetails(!showDetails)}
          className="w-full text-[9px] font-bold uppercase px-2 py-1 rounded bg-zinc-700 hover:bg-zinc-600 text-zinc-200 transition-all"
        >
          {showDetails ? '▼ Hide Details' : '▶ Show Details'}
        </button>

        {showDetails && (
          <>
            {/* SL & TP */}
            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <div className="bg-red-900/20 border border-red-700 rounded p-2 text-center">
                <span className="text-red-400 block text-[9px] font-bold mb-1">STOP LOSS</span>
                <span className="text-red-300 font-mono font-bold">${signal.plan.stopLoss.toFixed(2)}</span>
              </div>
              <div className="bg-emerald-900/20 border border-emerald-700 rounded p-2 text-center">
                <span className="text-emerald-400 block text-[9px] font-bold mb-1">TAKE PROFIT</span>
                <span className="text-emerald-300 font-mono font-bold">${signal.plan.takeProfit.toFixed(2)}</span>
              </div>
            </div>

            {/* Liquidation Price & Close */}
            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <div className="bg-purple-900/20 border border-purple-700 rounded p-2 text-center">
                <span className="text-purple-400 block text-[9px] font-bold mb-1">LIQ PRICE</span>
                <span className="text-purple-300 font-mono font-bold">
                  ${(signal.plan.entry - (signal.plan.entry - signal.plan.stopLoss) * 0.5).toFixed(2)}
                </span>
              </div>
              <div className={`${config.msgBg} border ${config.border} rounded p-2 text-center flex items-center justify-center`}>
                <button className={`text-[9px] font-bold uppercase px-2 py-1 rounded bg-zinc-700 hover:bg-zinc-600 text-zinc-200 transition-all`}>
                  Close ✕
                </button>
              </div>
            </div>

            {/* At Target Info */}
            {signal.plan.takeProfit && (
              <div className="bg-emerald-900/30 border-2 border-emerald-500 rounded-lg p-3 text-center">
                <div className="text-emerald-400 font-bold text-sm mb-1">💰 AT TARGET! 💰</div>
                <div className="text-[10px] text-emerald-300 space-y-1">
                  <div>Target: <span className="font-mono font-bold">${signal.plan.takeProfit.toFixed(2)}</span></div>
                  <div>Distance: <span className="font-mono font-bold">${Math.abs(currentPrice - signal.plan.takeProfit).toFixed(4)}</span></div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Status Bar */}
      <div className="w-full h-2 bg-zinc-800 rounded-full border border-zinc-600 overflow-hidden">
        <div
          className={`h-full transition-all ${
            status === 'critical' ? 'bg-red-500 shadow-[0_0_10px_#ef4444]' :
            status === 'take_profit' ? 'bg-emerald-500 shadow-[0_0_10px_#10b981]' :
            status === 'warning' ? 'bg-yellow-500 shadow-[0_0_10px_#eab308]' :
            status === 'winning' ? 'bg-green-500 shadow-[0_0_10px_#22c55e]' :
            'bg-zinc-500'
          }`}
          style={{ width: `${Math.max(20, Math.min(100, confidence))}%` }}
        />
      </div>
    </div>
  );
};

export default PositionStatusDisplay;
