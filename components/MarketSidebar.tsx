
import React, { useMemo, useState } from 'react';
import { MarketItem } from '../types';

interface MarketSidebarProps {
  marketData: Record<string, MarketItem>;
  selectedSymbol: string;
  onSelect: (symbol: string) => void;
  loading: boolean;
  isOpen: boolean;
  onClose: () => void;
}

const MarketSidebar: React.FC<MarketSidebarProps> = ({ 
  marketData, 
  selectedSymbol, 
  onSelect, 
  loading,
  isOpen,
  onClose
}) => {
  const [search, setSearch] = useState('');

  const sortedList = useMemo(() => {
    const items = Object.values(marketData) as MarketItem[];
    return items
      .sort((a, b) => b.volume - a.volume) // Sort by volume for "hottest" pairs
      .filter(item => item.symbol.toLowerCase().includes(search.toLowerCase()));
  }, [marketData, search]);

  // Classes for the sidebar container
  // Desktop: relative, flex, hidden on mobile logic handled by parent or override
  // Mobile: fixed, z-50, transition transform
  const baseClasses = "bg-zinc-950 border-r border-white/5 flex flex-col h-full z-30 flex-shrink-0 transition-transform duration-300 ease-in-out";
  const mobileClasses = `fixed inset-y-0 left-0 w-72 shadow-2xl ${isOpen ? 'translate-x-0' : '-translate-x-full'} lg:relative lg:translate-x-0 lg:w-64 lg:shadow-none`;

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-20 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar / Drawer */}
      <div className={`${baseClasses} ${mobileClasses}`}>
        {/* Header */}
        <div className="p-4 border-b border-white/5 bg-zinc-950 flex justify-between items-center">
          <h1 className="text-lg font-black tracking-tighter text-white flex items-center gap-1">
            <span className="text-redeye-accent">RedEye</span>
            <span className="text-zinc-600">Pro</span>
          </h1>
          {/* Mobile Close Button */}
          <button onClick={onClose} className="lg:hidden text-zinc-500 hover:text-white">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        
        <div className="p-4 pt-2 border-b border-white/5 bg-zinc-950">
          {/* Search */}
          <div className="relative group">
            <input 
              type="text" 
              placeholder="FIND TOKEN" 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 text-xs text-white p-2 pl-8 rounded focus:border-redeye-accent focus:bg-zinc-900 outline-none font-mono uppercase transition-all placeholder:text-zinc-600"
            />
            <svg className="w-3 h-3 text-zinc-500 absolute left-3 top-2.5 group-focus-within:text-redeye-accent transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="px-4 py-2 text-[9px] text-zinc-500 font-bold uppercase tracking-wider flex justify-between bg-zinc-900/30 sticky top-0 backdrop-blur-sm z-10">
             <span>Pair (Vol)</span>
             <span>Price / 24h</span>
          </div>
          
          {loading ? (
             <div className="p-8 text-center">
               <div className="w-5 h-5 border-2 border-redeye-accent border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
               <div className="text-[10px] text-zinc-600 animate-pulse font-mono">CONNECTING STREAM</div>
             </div>
          ) : (
            sortedList.slice(0, 100).map(item => ( // Limit rendering for perf
              <div 
                key={item.symbol}
                onClick={() => {
                  onSelect(item.symbol);
                  onClose(); // Close drawer on mobile selection
                }}
                className={`px-4 py-3 border-b border-white/[0.02] cursor-pointer hover:bg-white/[0.03] transition-all flex justify-between items-center group ${selectedSymbol === item.symbol ? 'bg-white/[0.08] border-l-2 border-l-redeye-accent pl-[14px]' : 'border-l-2 border-l-transparent'}`}
              >
                <div>
                  <div className={`font-bold text-xs group-hover:text-white transition-colors ${selectedSymbol === item.symbol ? 'text-white' : 'text-zinc-400'}`}>
                      {item.symbol.replace('USDT', '')}
                  </div>
                  <div className="text-[9px] text-zinc-600 font-mono">
                      VOL ${(item.volume / 1000000).toFixed(0)}M
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-mono text-zinc-300 font-medium">
                      {item.price.toFixed(item.price < 1 ? 4 : 2)}
                  </div>
                  <div className={`text-[9px] font-bold ${item.change >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                    {item.change > 0 ? '+' : ''}{item.change.toFixed(2)}%
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        
        {/* Footer Status */}
        <div className="p-2 border-t border-white/5 bg-zinc-950 text-[9px] text-zinc-600 flex justify-between items-center uppercase font-mono">
          <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 bg-emerald-500/50 rounded-full animate-pulse"></span>
              Streaming
          </div>
          <span>{sortedList.length} Mkts</span>
        </div>
      </div>
    </>
  );
};

export default MarketSidebar;
