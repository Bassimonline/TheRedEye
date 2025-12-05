
export interface TickerData {
  s: string; // Symbol
  c: string; // Close price
  P: string; // Price change percent
  v: string; // Total traded quote asset volume
  h: string; // High price
  l: string; // Low price
}

export interface MarketItem {
  symbol: string;
  price: number;
  change: number;
  volume: number;
  high: number;
  low: number;
  open?: number;
}

export interface Position {
  id: string;
  symbol: string;
  entryPrice: number;
  size: number; // in USDT
  type: 'LONG' | 'SHORT';
  leverage: number;
  timestamp: number;
  peakPnL?: number; // Highest recorded PnL % for this position
  lowPnL?: number; // Lowest recorded PnL % (drawdown tracking)
}

export interface TradePlan {
  action: 'BUY' | 'SELL' | 'HOLD';
  entry: number;
  stopLoss: number;
  takeProfit: number;
  confidence: number;
  reasoning: string;
  timeframe: string;
  riskReward?: string;
  invalidation?: number;
  confluenceScore?: number; // 0-5 indicator alignment
  riskPercent?: number; // % of balance risked
  positionSize?: number; // Calculated size based on risk
  huntingScore?: number; // 0-100 hunting entry quality
  multiTimeframeConfluence?: number; // 0-5 HTF alignment
  liquidity?: number; // 0-100 liquidity level
  sessionQuality?: number; // 0-100 time-based quality
}

export interface Signal {
  symbol: string;
  plan: TradePlan;
  timestamp: number;
  analysisData?: {
    volumeConfirmed?: boolean;
    divergenceDetected?: boolean;
    trendStrength?: 'weak' | 'moderate' | 'strong';
    entryValidation?: {
      canEnter: boolean;
      reason: string;
      entryType: 'trend' | 'mean-reversion' | 'none';
    };
  };
}

export type Kline = [
  number, // Open time
  string, // Open
  string, // High
  string, // Low
  string, // Close
  string, // Volume
  number, // Close time
  string, // Quote asset volume
  number, // Number of trades
  string, // Taker buy base asset volume
  string, // Taker buy quote asset volume
  string  // Ignore
];

export interface CandleData {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  ema20?: number;
  ema50?: number;
}

export interface Indicators {
  rsi: number;
  ema20: number;
  ema50: number;
  ema200?: number;
  macd: {
    macd: number;
    signal: number;
    histogram: number;
  };
  bollinger: {
    upper: number;
    middle: number;
    lower: number;
  };
  adx: number;
  atr?: number;
  volume?: number;
  volumeMA?: number;
  stochastic?: {
    k: number;
    d: number;
  };
  vwap?: number;
  candleStructure?: {
    bodyRatio: number;
    isLiquidityGrab: boolean;
    wickRatio: number;
  };
  supportResistance?: {
    resistance: number[];
    support: number[];
    nearestResistance: number;
    nearestSupport: number;
  };
  orderBlocks?: {
    buyBlock: number;
    sellBlock: number;
    blockStrength: number;
  };
  fairValueGaps?: {
    isGap: boolean;
    gapSize: number;
    gapDirection: 'up' | 'down';
  };
}

export interface LogEntry {
  id: string;
  timestamp: number;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'profit' | 'loss' | 'alert';
  color?: 'white' | 'green' | 'yellow' | 'red';
}
