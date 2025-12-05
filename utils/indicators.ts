
import { Kline, Indicators } from '../types';

export const calculateIndicators = (klines: Kline[]): Indicators | null => {
  // Changed: Accept as few as 52 candles (was requiring 200)
  if (!klines || klines.length < 52) return null;

  const closes = klines.map(k => parseFloat(k[4]));
  const highs = klines.map(k => parseFloat(k[2]));
  const lows = klines.map(k => parseFloat(k[3]));
  const volumes = klines.map(k => parseFloat(k[5]));
  const opens = klines.map(k => parseFloat(k[1]));

  const rsi = calculateRSI(closes, 14);
  const ema20 = calculateEMA(closes, 20);
  const ema50 = calculateEMA(closes, 50);
  
  // FIXED: Check if we have enough data for 200 EMA, if not, use 50 EMA as fallback
  const ema200 = closes.length >= 200 ? calculateEMA(closes, 200) : calculateEMA(closes, 50);
  
  const macd = calculateMACD(closes, 12, 26, 9);
  const bollinger = calculateBollingerBands(closes, 20, 2);
  const adx = calculateADX(highs, lows, closes, 14);
  const atr = calculateATR(highs, lows, closes, 14);
  const currentVolume = volumes[volumes.length - 1];
  const volumeMA = calculateEMA(volumes, 20);
  
  // PHASE 1 Indicators
  const stochastic = calculateStochastic(closes, highs, lows, 14, 3);
  const candleStructure = analyzeCandleStructure(opens, closes, highs, lows);
  
  // PHASE 2 Indicators
  const vwap = calculateVWAP(highs, lows, closes, volumes);
  const supportResistance = findSupportResistance(closes, highs, lows, 20);
  const orderBlocks = detectOrderBlocks(opens, closes, highs, lows, volumes);
  
  // PHASE 3 Indicators
  const fairValueGaps = detectFairValueGaps(opens, closes, highs, lows);

  return {
    rsi,
    ema20,
    ema50,
    ema200,
    macd,
    bollinger,
    adx,
    atr,
    volume: currentVolume,
    volumeMA,
    stochastic,
    candleStructure,
    vwap,
    supportResistance,
    orderBlocks,
    fairValueGaps
  };
};

const calculateRSI = (prices: number[], period: number = 14): number => {
  if (prices.length < period + 1) return 0;

  let gains = 0;
  let losses = 0;

  for (let i = prices.length - period - 1; i < prices.length - 1; i++) {
    const change = prices[i + 1] - prices[i];
    if (change >= 0) gains += change;
    else losses -= change;
  }

  const avgGain = gains / period;
  const avgLoss = losses / period;
  
  const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
  return 100 - (100 / (1 + rs));
};

const calculateEMA = (prices: number[], period: number): number => {
  const k = 2 / (period + 1);
  let ema = prices[0];
  for (let i = 1; i < prices.length; i++) {
    ema = prices[i] * k + ema * (1 - k);
  }
  return ema;
};

const calculateMACD = (prices: number[], fast: number, slow: number, signal: number) => {
  const fastEMA = prices.map((_, i) => calculateEMA(prices.slice(0, i + 1), fast));
  const slowEMA = prices.map((_, i) => calculateEMA(prices.slice(0, i + 1), slow));
  
  const macdLine = fastEMA.map((val, i) => val - slowEMA[i]);
  const signalLine = calculateEMA(macdLine, signal);
  
  const currentMACD = macdLine[macdLine.length - 1];
  
  return {
    macd: currentMACD,
    signal: signalLine,
    histogram: currentMACD - signalLine
  };
};

const calculateBollingerBands = (prices: number[], period: number, stdDevMultiplier: number) => {
  if (prices.length < period) return { upper: 0, middle: 0, lower: 0 };
  
  const slice = prices.slice(prices.length - period);
  const mean = slice.reduce((a, b) => a + b, 0) / period;
  
  const squaredDiffs = slice.map(p => Math.pow(p - mean, 2));
  const variance = squaredDiffs.reduce((a, b) => a + b, 0) / period;
  const stdDev = Math.sqrt(variance);

  return {
    upper: mean + (stdDev * stdDevMultiplier),
    middle: mean,
    lower: mean - (stdDev * stdDevMultiplier)
  };
};

// Calculate True Range for ATR
const calculateTrueRange = (high: number, low: number, prevClose: number): number => {
  const range1 = high - low;
  const range2 = Math.abs(high - prevClose);
  const range3 = Math.abs(low - prevClose);
  return Math.max(range1, range2, range3);
};

// Calculate Average True Range (14 periods)
const calculateATR = (highs: number[], lows: number[], closes: number[], period: number): number => {
  if (closes.length < period) return 0;
  
  const trueRanges: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    const tr = calculateTrueRange(highs[i], lows[i], closes[i - 1]);
    trueRanges.push(tr);
  }
  
  // Simple Average for first period
  let atr = trueRanges.slice(0, period).reduce((a, b) => a + b, 0) / period;
  
  // Smooth subsequent values
  for (let i = period; i < trueRanges.length; i++) {
    atr = (atr * (period - 1) + trueRanges[i]) / period;
  }
  
  return atr;
};

// Improved ADX calculation based on directional movement
const calculateADX = (highs: number[], lows: number[], closes: number[], period: number): number => {
  if (highs.length < period * 2) return 50; // Default mid-range

  // Calculate Plus DM and Minus DM
  const plusDM: number[] = [];
  const minusDM: number[] = [];
  
  for (let i = 1; i < highs.length; i++) {
    const highDiff = highs[i] - highs[i - 1];
    const lowDiff = lows[i - 1] - lows[i];
    
    const pDM = highDiff > 0 && highDiff > lowDiff ? highDiff : 0;
    const mDM = lowDiff > 0 && lowDiff > highDiff ? lowDiff : 0;
    
    plusDM.push(pDM);
    minusDM.push(mDM);
  }
  
  // Calculate TR for ATR
  const trueRanges: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    const tr = calculateTrueRange(highs[i], lows[i], closes[i - 1]);
    trueRanges.push(tr);
  }
  
  // Average over period
  const sumPlusDM = plusDM.slice(-period).reduce((a, b) => a + b, 0);
  const sumMinusDM = minusDM.slice(-period).reduce((a, b) => a + b, 0);
  const sumTR = trueRanges.slice(-period).reduce((a, b) => a + b, 0);
  
  // Directional Indicators
  const plusDI = (sumPlusDM / sumTR) * 100;
  const minusDI = (sumMinusDM / sumTR) * 100;
  
  // DX = |+DI - -DI| / (+DI + -DI) * 100
  const dx = ((Math.abs(plusDI - minusDI)) / (plusDI + minusDI)) * 100;
  
  // ADX is smoothed DX (for simplicity, return DX)
  return Math.min(Math.max(dx, 0), 100); // Clamp 0-100
};

// ============ PHASE 1: STOCHASTIC OSCILLATOR ============
const calculateStochastic = (closes: number[], highs: number[], lows: number[], period: number = 14, smoothK: number = 3): { k: number; d: number } => {
  if (closes.length < period) return { k: 50, d: 50 };
  
  const recentHighs = highs.slice(-period);
  const recentLows = lows.slice(-period);
  const highestHigh = Math.max(...recentHighs);
  const lowestLow = Math.min(...recentLows);
  
  const currentClose = closes[closes.length - 1];
  const fastK = ((currentClose - lowestLow) / (highestHigh - lowestLow)) * 100 || 50;
  
  // Smooth K line
  const recentCloses = closes.slice(-period * 2);
  const kValues = [];
  for (let i = period; i < recentCloses.length; i++) {
    const h = Math.max(...recentCloses.slice(i - period, i));
    const l = Math.min(...recentCloses.slice(i - period, i));
    const k = ((recentCloses[i] - l) / (h - l)) * 100 || 50;
    kValues.push(k);
  }
  
  const k = kValues.slice(-smoothK).reduce((a, b) => a + b, 0) / smoothK;
  const d = kValues.slice(-smoothK * 3).reduce((a, b) => a + b, 0) / Math.min(smoothK * 3, kValues.length);
  
  return { k: Math.min(Math.max(k, 0), 100), d: Math.min(Math.max(d, 0), 100) };
};

// ============ PHASE 1: CANDLE STRUCTURE ANALYSIS ============
const analyzeCandleStructure = (opens: number[], closes: number[], highs: number[], lows: number[]) => {
  if (closes.length < 2) return { bodyRatio: 0, isLiquidityGrab: false, wickRatio: 0 };
  
  const currentOpen = opens[opens.length - 1];
  const currentClose = closes[closes.length - 1];
  const currentHigh = highs[highs.length - 1];
  const currentLow = lows[lows.length - 1];
  
  const prevLow = lows[lows.length - 2];
  const prevWick = Math.abs(highs[highs.length - 2] - lows[lows.length - 2]);
  
  // Body ratio: size of body vs full candle range
  const bodySize = Math.abs(currentClose - currentOpen);
  const rangeSize = currentHigh - currentLow;
  const bodyRatio = rangeSize > 0 ? bodySize / rangeSize : 0;
  
  // Wick ratio: upper and lower wicks
  const upperWick = currentHigh - Math.max(currentOpen, currentClose);
  const lowerWick = Math.min(currentOpen, currentClose) - currentLow;
  const wickRatio = Math.max(upperWick, lowerWick) / (rangeSize || 1);
  
  // Liquidity grab: current wick touched previous low
  const isLiquidityGrab = currentLow <= prevLow && currentClose > currentOpen;
  
  return { bodyRatio, isLiquidityGrab, wickRatio };
};

// ============ PHASE 2: VWAP CALCULATION ============
const calculateVWAP = (highs: number[], lows: number[], closes: number[], volumes: number[]): number => {
  if (closes.length === 0) return 0;
  
  let cumulativeTP = 0;
  let cumulativeVolume = 0;
  
  const length = Math.min(closes.length, 200);
  for (let i = closes.length - length; i < closes.length; i++) {
    const typicalPrice = (highs[i] + lows[i] + closes[i]) / 3;
    cumulativeTP += typicalPrice * volumes[i];
    cumulativeVolume += volumes[i];
  }
  
  return cumulativeVolume > 0 ? cumulativeTP / cumulativeVolume : closes[closes.length - 1];
};

// ============ PHASE 2: SUPPORT & RESISTANCE DETECTION ============
const findSupportResistance = (closes: number[], highs: number[], lows: number[], lookback: number = 20) => {
  const resistance: number[] = [];
  const support: number[] = [];
  
  // Find local highs and lows
  for (let i = 1; i < Math.min(closes.length - 1, lookback); i++) {
    const idx = closes.length - lookback + i;
    if (highs[idx] > highs[idx - 1] && highs[idx] > highs[idx + 1]) {
      resistance.push(highs[idx]);
    }
    if (lows[idx] < lows[idx - 1] && lows[idx] < lows[idx + 1]) {
      support.push(lows[idx]);
    }
  }
  
  const currentPrice = closes[closes.length - 1];
  const nearestResistance = resistance.filter(r => r > currentPrice).length > 0 
    ? Math.min(...resistance.filter(r => r > currentPrice))
    : Math.max(...resistance);
  const nearestSupport = support.filter(s => s < currentPrice).length > 0 
    ? Math.max(...support.filter(s => s < currentPrice))
    : Math.min(...support);
  
  return { resistance, support, nearestResistance, nearestSupport };
};

// ============ PHASE 2: ORDER BLOCK DETECTION ============
const detectOrderBlocks = (opens: number[], closes: number[], highs: number[], lows: number[], volumes: number[]) => {
  if (closes.length < 5) return { buyBlock: 0, sellBlock: 0, blockStrength: 0 };
  
  // Check last 3 candles for aggressive moves
  let buyBlock = 0;
  let sellBlock = 0;
  let blockStrength = 0;
  
  const recentVolumes = volumes.slice(-3);
  const avgVolume = recentVolumes.reduce((a, b) => a + b, 0) / recentVolumes.length;
  
  // Bullish candle with high volume = buy block forming
  if (closes[closes.length - 1] > opens[opens.length - 1] && volumes[volumes.length - 1] > avgVolume * 1.3) {
    buyBlock = highs[highs.length - 1];
    blockStrength = Math.min(volumes[volumes.length - 1] / avgVolume * 20, 100);
  }
  
  // Bearish candle with high volume = sell block forming
  if (closes[closes.length - 1] < opens[opens.length - 1] && volumes[volumes.length - 1] > avgVolume * 1.3) {
    sellBlock = lows[lows.length - 1];
    blockStrength = Math.min(volumes[volumes.length - 1] / avgVolume * 20, 100);
  }
  
  return { buyBlock, sellBlock, blockStrength };
};

// ============ PHASE 3: FAIR VALUE GAP DETECTION ============
const detectFairValueGaps = (opens: number[], closes: number[], highs: number[], lows: number[]): { isGap: boolean; gapSize: number; gapDirection: 'up' | 'down' } => {
  if (closes.length < 3) return { isGap: false, gapSize: 0, gapDirection: 'up' };
  
  const current = { high: highs[highs.length - 1], low: lows[lows.length - 1] };
  const prev1 = { high: highs[highs.length - 2], low: lows[lows.length - 2] };
  const prev2 = { high: highs[highs.length - 3], low: lows[lows.length - 3] };
  
  // Bullish FVG: current low > prev1 high (gap up)
  const bullishGap = current.low > prev1.high;
  const gapSizeBull = bullishGap ? current.low - prev1.high : 0;
  
  // Bearish FVG: current high < prev1 low (gap down)
  const bearishGap = current.high < prev1.low;
  const gapSizeBear = bearishGap ? prev1.low - current.high : 0;
  
  const isGap = bullishGap || bearishGap;
  const gapSize = Math.max(gapSizeBull, gapSizeBear);
  const gapDirection: 'up' | 'down' = bullishGap ? 'up' : 'down';
  
  return { isGap, gapSize, gapDirection };
};

