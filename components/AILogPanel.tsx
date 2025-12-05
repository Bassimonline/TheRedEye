
import React, { useEffect, useRef, useState } from 'react';
import { LogEntry } from '../types';

interface AILogPanelProps {
  logs: LogEntry[];
}

const AILogPanel: React.FC<AILogPanelProps> = ({ logs }) => {
  const bottomRef = useRef<HTMLDivElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const getLogColor = (log: LogEntry): string => {
    if (log.color === 'green') return 'text-green-400';
    if (log.color === 'red') return 'text-red-500';
    if (log.color === 'yellow') return 'text-yellow-300';
    if (log.color === 'white') return 'text-white';
    
    switch(log.type) {
      case 'profit': return 'text-green-400 font-bold';
      case 'loss': return 'text-red-500 font-bold';
      case 'success': return 'text-green-400';
      case 'warning': return 'text-yellow-300';
      case 'error': return 'text-red-500 font-bold';
      case 'alert': return 'text-yellow-300';
      case 'info': default: return 'text-white';
    }
  };

  const getBorderColor = (log: LogEntry): string => {
    if (log.color === 'green' || log.type === 'profit' || log.type === 'success') return 'border-green-500/50';
    if (log.color === 'red' || log.type === 'loss' || log.type === 'error') return 'border-red-500/50';
    if (log.color === 'yellow' || log.type === 'alert' || log.type === 'warning') return 'border-yellow-500/50';
    return 'border-zinc-700/50';
  };

  const LogContent = () => (
    <>
      <div className="flex items-center justify-between px-4 py-2 bg-zinc-900 border-b border-zinc-800 z-10 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-redeye-accent animate-pulse"></div>
          <h3 className="text-zinc-400 text-[10px] uppercase tracking-widest font-bold">📊 AI Decision Log - Real-Time</h3>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            <span className="w-1 h-1 bg-green-500 rounded-full"></span>
            <span className="w-1 h-1 bg-yellow-500 rounded-full"></span>
            <span className="w-1 h-1 bg-red-500 rounded-full"></span>
          </div>
          {isExpanded && (
            <button
              onClick={() => setIsExpanded(false)}
              className="ml-2 text-zinc-400 hover:text-white transition-colors p-1 hover:bg-white/10 rounded"
              title="Close popup"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 relative z-0 space-y-1.5 bg-black">
        {logs.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center opacity-30">
            <div className="text-[10px] text-zinc-500 uppercase">🔄 Awaiting Analysis...</div>
          </div>
        )}
        {logs.map((log) => (
          <div key={log.id} className={`text-[9px] leading-relaxed flex gap-2 animate-in fade-in slide-in-from-left-1 duration-200 border-l-2 ${getBorderColor(log)} hover:bg-white/[0.05] pl-2 py-1 transition-colors`}>
            <span className="text-zinc-500 shrink-0 font-medium font-mono min-w-fit">
              {new Date(log.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute:'2-digit', second:'2-digit' })}
            </span>
            <span className={`break-words font-medium ${getLogColor(log)}`}>
              {log.message}
            </span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Retro Scanline Overlay */}
      <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(0,0,0,0)_50%,rgba(0,0,0,0.2)_50%),linear-gradient(90deg,rgba(255,0,0,0.03),rgba(0,255,0,0.01),rgba(0,0,255,0.03))] z-20 bg-[length:100%_3px,3px_100%] opacity-40"></div>
    </>
  );

  // Expanded Popup Version
  if (isExpanded) {
    return (
      <>
        {/* Backdrop */}
        <div 
          className="fixed inset-0 bg-black/50 z-40 backdrop-blur-sm"
          onClick={() => setIsExpanded(false)}
        />
        
        {/* Popup Window */}
        <div className="fixed inset-4 md:inset-8 z-50 flex flex-col font-mono bg-black border-2 border-redeye-accent/50 rounded-lg shadow-2xl overflow-hidden">
          <LogContent />
        </div>
      </>
    );
  }

  // Compact Version with Expand Button
  return (
    <div className="flex flex-col font-mono h-full bg-black relative">
      <div className="flex items-center justify-between px-4 py-2 bg-zinc-900 border-b border-zinc-800 z-10 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-redeye-accent animate-pulse"></div>
          <h3 className="text-zinc-400 text-[10px] uppercase tracking-widest font-bold">📊 AI Decision Log - Real-Time</h3>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            <span className="w-1 h-1 bg-green-500 rounded-full"></span>
            <span className="w-1 h-1 bg-yellow-500 rounded-full"></span>
            <span className="w-1 h-1 bg-red-500 rounded-full"></span>
          </div>
          <button
            onClick={() => setIsExpanded(true)}
            className="ml-2 text-zinc-400 hover:text-redeye-accent transition-all p-1 hover:bg-redeye-accent/10 rounded hover:scale-110"
            title="Expand logs in fullscreen popup"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6v4m12-4h-4v4M10 18H6v-4m12 4h-4v-4" />
            </svg>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 relative z-0 space-y-1.5 bg-black">
        {logs.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center opacity-30">
            <div className="text-[10px] text-zinc-500 uppercase">🔄 Awaiting Analysis...</div>
          </div>
        )}
        {logs.map((log) => (
          <div key={log.id} className={`text-[9px] leading-relaxed flex gap-2 animate-in fade-in slide-in-from-left-1 duration-200 border-l-2 ${getBorderColor(log)} hover:bg-white/[0.05] pl-2 py-1 transition-colors`}>
            <span className="text-zinc-500 shrink-0 font-medium font-mono min-w-fit">
              {new Date(log.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute:'2-digit', second:'2-digit' })}
            </span>
            <span className={`break-words font-medium ${getLogColor(log)}`}>
              {log.message}
            </span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Retro Scanline Overlay */}
      <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(0,0,0,0)_50%,rgba(0,0,0,0.2)_50%),linear-gradient(90deg,rgba(255,0,0,0.03),rgba(0,255,0,0.01),rgba(0,0,255,0.03))] z-20 bg-[length:100%_3px,3px_100%] opacity-40"></div>
    </div>
  );
};

export default AILogPanel;
