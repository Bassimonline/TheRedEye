
import React, { useState } from 'react';
import { MarketItem } from '../types';

interface OrderEntryProps {
  selectedToken: MarketItem | null;
  balance: number;
  onPlaceOrder: (type: 'LONG' | 'SHORT', size: number, leverage: number) => void;
}

const OrderEntry: React.FC<OrderEntryProps> = ({ selectedToken, balance, onPlaceOrder }) => {
  const [leverage, setLeverage] = useState(20);
  const [margin, setMargin] = useState(100);

  if (!selectedToken) return null;

  const maxMargin = balance;
  const positionSize = margin * leverage;

  const handleTrade = (type: 'LONG' | 'SHORT') => {
    if (margin > balance) return;
    if (margin <= 0) return;
    onPlaceOrder(type, positionSize, leverage);
  };

  return (
    <div className="font-mono">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-zinc-400 text-xs uppercase tracking-widest font-bold">Quick Execute</h3>
        <span className="text-[10px] text-zinc-500 bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded">ISO</span>
      </div>
      
      {/* Leverage Slider */}
      <div className="mb-4">
        <div className="flex justify-between text-[10px] text-zinc-500 mb-1">
          <span>LEV</span>
          <span className="text-white font-bold">{leverage}x</span>
        </div>
        <input 
          type="range" 
          min="1" 
          max="125" 
          value={leverage} 
          onChange={(e) => setLeverage(parseInt(e.target.value))}
          className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-redeye-accent"
        />
      </div>

      {/* Margin Input */}
      <div className="mb-4">
        <div className="relative group">
            <span className="absolute left-3 top-2.5 text-zinc-500 text-sm">$</span>
            <input 
            type="number" 
            value={margin} 
            max={maxMargin}
            onChange={(e) => setMargin(Number(e.target.value))}
            className="w-full bg-zinc-950 border border-zinc-800 text-white p-2 pl-6 text-right rounded focus:border-redeye-accent outline-none font-bold text-sm transition-colors"
            />
            <div className="absolute right-10 top-2.5 text-[10px] text-zinc-600 pointer-events-none">MARGIN</div>
        </div>
        <div className="text-right mt-1 text-[10px] text-zinc-500">
           Size: <span className="text-white">${(margin * leverage).toLocaleString()}</span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button 
          onClick={() => handleTrade('LONG')}
          className="relative bg-emerald-900/20 border border-emerald-900/50 hover:border-emerald-500/50 text-emerald-500 hover:bg-emerald-900/40 py-2.5 rounded transition-all uppercase font-bold text-xs"
        >
          LONG
        </button>
        <button 
          onClick={() => handleTrade('SHORT')}
          className="relative bg-red-900/20 border border-red-900/50 hover:border-red-500/50 text-red-500 hover:bg-red-900/40 py-2.5 rounded transition-all uppercase font-bold text-xs"
        >
          SHORT
        </button>
      </div>
    </div>
  );
};

export default OrderEntry;
