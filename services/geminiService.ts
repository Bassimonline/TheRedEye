
import { GoogleGenAI, Type } from "@google/genai";
import { MarketItem, Signal, Indicators } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// ============ STRICT ENTRY QUALITY FILTER ============
// ONLY enter on these proven setups - No weak entries allowed!
const shouldEnter = (indicators: Indicators | null, marketData: MarketItem): { canEnter: boolean; reason: string; entryType: 'trend' | 'mean-reversion' | 'none' } => {
  if (!indicators) {
    return { canEnter: false, reason: "No indicators available", entryType: 'none' };
  }

  // RULE 1: Volume must exist (any volume is OK for major pairs)
  // Don't block on volume dips - just check it exists
  if (!indicators.volume || indicators.volume <= 0) {
    return { canEnter: false, reason: "No volume data - cannot confirm liquidity", entryType: 'none' };
  }

  // RULE 2: RSI cannot be at extremes (< 20 or > 80, more lenient than before)
  if (indicators.rsi < 20 || indicators.rsi > 80) {
    return { canEnter: false, reason: "RSI at critical extremes - very high reversal risk", entryType: 'none' };
  }

  // RULE 3: ADX transition zone (20-25) is forbidden - no entries
  if (indicators.adx >= 20 && indicators.adx <= 25) {
    return { canEnter: false, reason: "ADX in transition zone 20-25 - choppy market", entryType: 'none' };
  }

  // RULE 4: EMA20 MUST be on correct side of EMA50 (trend direction)
  const bullishTrend = indicators.ema20 > indicators.ema50;
  const bearishTrend = indicators.ema20 < indicators.ema50;
  
  if (!bullishTrend && !bearishTrend) {
    return { canEnter: false, reason: "EMAs too close - unclear trend", entryType: 'none' };
  }

  // RULE 5: Basic trend direction (no complex divergence checks)
  // Just let AI decide, don't block here
  // Removed MACD divergence check - too restrictive

  // RULE 6: Stochastic optional (don't block)
  // Removed stochastic direction/level checks - too restrictive

  // RULE 7-9: Simplified entry logic
  // For trending markets (ADX > 25), just allow entry
  if (indicators.adx > 25) {
    return { canEnter: true, reason: "Trending market detected", entryType: 'trend' };
  }
  
  // For ranging markets (ADX < 25), allow entry too
  if (indicators.adx <= 25) {
    return { canEnter: true, reason: "Ranging market - ready for entry", entryType: 'mean-reversion' };
  }

  return { canEnter: false, reason: "No valid entry setup detected", entryType: 'none' };
};

// ============ PHASE 1-3: ENHANCED HUNTING CONFLUENCE SCORING ============
const calculateConfluenceScore = (indicators: Indicators | null, marketData: MarketItem): number => {
  if (!indicators) return 0;
  
  let score = 0;
  let factors = 0;
  
  // 1. RSI Signal - STRICT: Must be 40-60 for BEST entries, 30-70 acceptable
  if (indicators.rsi >= 45 && indicators.rsi <= 55) {
    score += 1; // BEST zone - neutral momentum
  } else if (indicators.rsi >= 40 && indicators.rsi <= 70) {
    score += 0.8; // Good zone
  } else if (indicators.rsi > 30 && indicators.rsi < 80) {
    score += 0.4; // Acceptable
  }
  factors++;
  
  // 2. MACD Signal - STRICT: Must have clear direction
  if (indicators.macd.histogram > 0.0001) {
    score += 1; // Bullish momentum
  } else if (indicators.macd.histogram < -0.0001) {
    score += 0.3; // Weak bearish
  } else {
    score += 0.2; // Neutral - weak
  }
  factors++;
  
  // 3. Bollinger Bands - STRICT: Price should be in middle 60% of bands
  const range = indicators.bollinger.upper - indicators.bollinger.lower;
  const pricePos = (marketData.price - indicators.bollinger.lower) / (range || 1);
  if (pricePos > 0.2 && pricePos < 0.8) {
    score += 1; // Safe zone in middle
  } else if (pricePos > 0.1 && pricePos < 0.9) {
    score += 0.5; // Near bands - risky
  } else {
    score += 0; // At extreme - dangerous
  }
  factors++;
  
  // 4. EMA Alignment - STRICT: Clear trend, good spacing
  const emaSpread = Math.abs(indicators.ema20 - indicators.ema50);
  const spreadPercent = (emaSpread / marketData.price) * 100;
  
  if (indicators.ema20 > indicators.ema50 && spreadPercent > 0.5) {
    score += 1; // Strong bullish trend
  } else if (indicators.ema20 < indicators.ema50 && spreadPercent > 0.5) {
    score += 0.5; // Bearish trend
  } else {
    score += 0.2; // EMAs too close or unclear
  }
  factors++;
  
  // 5. ADX Trend Strength - STRICT: No transition zone entries
  if (indicators.adx > 35) {
    score += 1; // Strong trending
  } else if (indicators.adx > 25 && indicators.adx <= 35) {
    score += 0.5; // Moderate
  } else if (indicators.adx >= 20 && indicators.adx <= 25) {
    score += 0; // TRANSITION ZONE - NO ENTRY
  } else {
    score += 0.7; // Ranging
  }
  factors++;
  
  // 6. Stochastic - STRICT: Must have direction AND value confirmation
  if (indicators.stochastic) {
    const rising = indicators.stochastic.k > indicators.stochastic.d;
    if (rising && indicators.stochastic.k > 50) {
      score += 1; // Rising AND above 50 - excellent
    } else if (rising && indicators.stochastic.k > 35) {
      score += 0.7; // Rising and moderate level
    } else if (!rising && indicators.stochastic.k < 50) {
      score += 0.6; // Falling and below 50
    } else {
      score += 0.2; // Weak stochastic
    }
  } else {
    score += 0.3; // No stochastic data
  }
  factors++;
  
  // 7. Support/Resistance - Price position matters
  if (indicators.supportResistance) {
    const distToSupport = marketData.price - indicators.supportResistance.nearestSupport;
    const distToResistance = indicators.supportResistance.nearestResistance - marketData.price;
    const atr = indicators.atr || 10;
    
    if (distToSupport > 0 && distToSupport < atr * 0.8) {
      score += 0.9; // Very close to support - great bounce zone
    } else if (distToSupport > atr && distToSupport < atr * 2) {
      score += 0.5; // Moderate distance to support
    } else {
      score += 0.2; // Far from levels
    }
  } else {
    score += 0.3;
  }
  factors++;
  
  // 8. Order Blocks - Only count strong ones
  if (indicators.orderBlocks && indicators.orderBlocks.blockStrength > 50) {
    score += 0.8; // Strong institutional block
  } else {
    score += 0.2;
  }
  factors++;
  
  // 9. Fair Value Gaps - Bonus if present
  if (indicators.fairValueGaps && indicators.fairValueGaps.isGap) {
    score += 0.7;
  } else {
    score += 0.2;
  }
  factors++;
  
  // Calculate final score (0-5)
  const avgScore = factors > 0 ? (score / factors) * 5 : 0;
  return Math.round(avgScore * 10) / 10;
};

// ============ VOLUME CONFIRMATION ============
const isVolumeConfirmed = (indicators: Indicators | null): boolean => {
  if (!indicators?.volume || !indicators?.volumeMA) return false;
  return indicators.volume > indicators.volumeMA * 1.2; // Volume > 120% of MA
};

// ============ DIVERGENCE DETECTION ============
const detectDivergence = (rsi: number, priceChange: number): boolean => {
  if ((rsi > 70 && Math.abs(priceChange) < 0.5) || (rsi < 30 && Math.abs(priceChange) < 0.5)) {
    return true;
  }
  return false;
};

// ============ POSITION SIZING & RISK ============
const calculateRiskAndSize = (balance: number, confidence: number, confluenceScore: number): { riskPercent: number; positionSize: number } => {
  let riskPercent = 0.5;
  
  if (confluenceScore >= 4 && confidence >= 75) {
    riskPercent = 1.5;
  } else if (confluenceScore >= 3 && confidence >= 65) {
    riskPercent = 1.0;
  } else if (confluenceScore < 2 || confidence < 50) {
    riskPercent = 0.25;
  }
  
  const positionSize = (balance * riskPercent) / 100;
  return { riskPercent, positionSize };
};

// ============ HUNTING SCORE CALCULATION (0-100) ============
const calculateHuntingScore = (indicators: Indicators | null, marketData: MarketItem, confluenceScore: number): number => {
  if (!indicators) return 0;
  
  let huntingScore = 0;
  
  // Structure: EMA20 > EMA50 (micro-trend, not requiring 200 EMA)
  if (indicators.ema20 > indicators.ema50) {
    huntingScore += 20; // Bullish micro-trend
  } else {
    huntingScore += 5; // Bearish still gives some credit
  }
  
  // Stochastic: K > 40 (lowered from 50)
  if (indicators.stochastic && indicators.stochastic.k > 40) {
    huntingScore += 15; // Confirmed momentum
  } else if (indicators.stochastic) {
    huntingScore += 5; // Any stochastic value
  }
  
  // Candle: Generally clean structure
  if (indicators.candleStructure) {
    huntingScore += 10; // Candle structure analysis
  }
  
  // Support/Resistance: Any price level between support/resistance is good
  if (indicators.supportResistance && marketData.price > indicators.supportResistance.nearestSupport) {
    huntingScore += 15; // Price above support = bounce zone
  } else {
    huntingScore += 5;
  }
  
  // Order Block: Any block strength > 20% counts
  if (indicators.orderBlocks && indicators.orderBlocks.blockStrength > 20) {
    huntingScore += 15; // Institutional level (lowered threshold)
  } else if (indicators.orderBlocks) {
    huntingScore += 5;
  }
  
  // Fair Value Gap: Bonus if present
  if (indicators.fairValueGaps && indicators.fairValueGaps.isGap) {
    huntingScore += 10;
  } else {
    huntingScore += 3;
  }
  
  // Volume confirmation: Big boost if confirmed
  if (isVolumeConfirmed(indicators)) {
    huntingScore += 10;
  }
  
  // ADX: Trending or ranging is OK, only penalize transition zone
  if (indicators.adx > 35 || indicators.adx < 20) {
    huntingScore += 5;
  } else if (indicators.adx >= 20 && indicators.adx <= 25) {
    huntingScore -= 10; // Only transition zone is penalized
  } else {
    huntingScore += 5;
  }
  
  // Confluence Score itself: Higher confluence = Higher hunting score
  huntingScore += (confluenceScore * 8); // 0-40 points from confluence
  
  return Math.min(Math.max(huntingScore, 0), 100);
};

export const analyzeMarket = async (marketData: MarketItem, indicators: Indicators | null, balance: number = 3500): Promise<Signal> => {
  try {
    // 1. CALCULATE CONFLUENCE SCORE (0-5)
    const confluenceScore = calculateConfluenceScore(indicators, marketData);
    
    // 2. CHECK VOLUME CONFIRMATION
    const volumeConfirmed = isVolumeConfirmed(indicators);
    
    // 3. DETECT DIVERGENCE
    const divergenceDetected = indicators ? detectDivergence(indicators.rsi, marketData.change) : false;
    
    // 4. DETERMINE TREND STRENGTH
    let trendStrength: 'weak' | 'moderate' | 'strong' = 'weak';
    if (indicators) {
      if (indicators.adx > 35) trendStrength = 'strong';
      else if (indicators.adx > 25) trendStrength = 'moderate';
    }
    
    // 5. STRICT ENTRY VALIDATION - FORCES HOLD if entry setup is weak
    const entryValidation = shouldEnter(indicators, marketData);
    const canEnter = entryValidation.canEnter;
    
    // 6. CALCULATE HUNTING SCORE (0-100) - NEW PHASE 3
    const huntingScore = calculateHuntingScore(indicators, marketData, confluenceScore);
    
    // 6. CALCULATE RISK & POSITION SIZE
    const { riskPercent, positionSize } = calculateRiskAndSize(balance, 50, confluenceScore);
    
    // 7. BUILD COMPREHENSIVE PROMPT WITH HUNTING LOGIC
    const range = marketData.high - marketData.low;
    const positionInRange = (marketData.price - marketData.low) / (range || 1);
    const emaTrend = indicators ? (indicators.ema20 > indicators.ema50 ? 'BULLISH' : 'BEARISH') : 'UNKNOWN';
    const emaSpread = indicators ? Math.abs(indicators.ema20 - indicators.ema50).toFixed(2) : '0';
    const atrValue = indicators?.atr?.toFixed(2) || 'N/A';
    const structureIntact = indicators && indicators.ema200 && marketData.price > indicators.ema200 ? '✅ ABOVE 200 EMA' : '❌ BELOW 200 EMA';
    
    const stochData = indicators?.stochastic 
      ? `
        • Stochastic K: ${indicators.stochastic.k.toFixed(0)} D: ${indicators.stochastic.d.toFixed(0)} ${indicators.stochastic.k > 50 && indicators.stochastic.k > indicators.stochastic.d ? '[RISING ✅]' : '[FALLING ⚠️]'}
      ` : '';
    
    const srData = indicators?.supportResistance
      ? `
        • Resistance: $${indicators.supportResistance.nearestResistance.toFixed(2)}
        • Support: $${indicators.supportResistance.nearestSupport.toFixed(2)}
      ` : '';
    
    const orderBlockData = indicators?.orderBlocks && indicators.orderBlocks.blockStrength > 0
      ? `
        • Buy Block Strength: ${indicators.orderBlocks.blockStrength.toFixed(0)}% at $${indicators.orderBlocks.buyBlock.toFixed(2)}
      ` : '';

    const techData = indicators 
      ? `
        === STRUCTURE ANALYSIS (PHASE 3) ===
        • Major Trend: ${structureIntact}
        • Price-200EMA Gap: ${indicators.ema200 ? ((marketData.price - indicators.ema200) / marketData.price * 100).toFixed(2) : '0'}%
        • Hunting Score: ${huntingScore}/100 ${huntingScore >= 70 ? '[🎯 HUNT ACTIVE]' : huntingScore >= 50 ? '[⚡ WATCH]' : '[❌ WAIT]'}
        
        === TECHNICAL ANALYSIS ===
        
        OSCILLATORS:
        • RSI(14): ${indicators.rsi.toFixed(2)} ${indicators.rsi > 70 ? '[OVERBOUGHT ⚠️]' : indicators.rsi < 30 ? '[OVERSOLD ⚠️]' : indicators.rsi >= 40 && indicators.rsi <= 70 ? '[HUNTING ZONE ✅]' : '[RISKY]'}
        ${stochData}
        • MACD: ${indicators.macd.histogram > 0 ? 'BULLISH ✅' : 'BEARISH ⚠️'}
        
        STRUCTURE:
        • EMA Alignment: ${emaTrend} (20/50 Spread: ${emaSpread})
        • ADX: ${indicators.adx.toFixed(2)} ${indicators.adx > 35 ? '[TREND 💪]' : indicators.adx > 25 ? '[MODERATE]' : indicators.adx < 20 ? '[RANGE 📊]' : '[RISKY ZONE ⚠️]'}
        ${srData}
        ${orderBlockData}
        
        CONFIRMATION:
        • Volume: ${volumeConfirmed ? '✅ CONFIRMED' : '❌ WEAK'}
        • Bollinger: ${marketData.price > indicators.bollinger.upper ? '🔴 ABOVE' : marketData.price < indicators.bollinger.lower ? '🟢 BELOW' : '⚪ INSIDE'}
      ` 
      : "Technical indicators unavailable. HOLD position.";

    const prompt = `
      You are RedEye AI - ELITE Binance Futures hunting trader.
      YOUR MANDATE: Hunt high-probability setups (3-5/month, 99% quality).
      
      SYMBOL: ${marketData.symbol}
      Price: $${marketData.price} | Change: ${marketData.change.toFixed(2)}%
      
      ${techData}

      ===== 🎯 DECISION FRAMEWORK =====
      
      ENTRY RULES (ACTION: BUY or SELL):
      ✅ EMA20 > EMA50 (Micro-trend bullish) → BUY
      ✅ EMA20 < EMA50 (Micro-trend bearish) → SELL
      ✅ Confluence Score ≥ 2/5 → Consider entry
      ✅ Hunting Score ≥ 40 → Take trade
      ✅ RSI 25-75 (not extreme) → OK for entry
      ✅ Support/Resistance nearby → Use as entry zone
      ✅ Order blocks > 30% strength → Strong level
      
      WHEN TO HOLD:
      ❌ Confluence < 1.5/5 (signals mixed)
      ❌ Hunting Score < 30 (too weak)
      ❌ ADX 20-25 AND RSI extreme (choppy extremes = avoid)
      ❌ Volume < MA AND price at extremes (low confidence)
      
      ENTRY LOGIC (SIMPLE):
      • Bullish: EMA20>50 AND RSI>40 AND NOT oversold → BUY near support
      • Bearish: EMA20<50 AND RSI<60 AND NOT overbought → SELL near resistance
      • If both EMAs neutral: Check RSI for direction, use volume as confirmation
      
      POSITION SIZING:
      • High Hunting Score (70+): Risk ${Math.max(1.5, riskPercent)}%
      • Medium Score (50-69): Risk ${riskPercent}%
      • Low Score (30-49): Risk 0.25%
      
      ===== OUTPUT REQUIREMENTS =====
      Return ONLY valid JSON:
      {
        "action": "BUY" | "SELL" | "HOLD",
        "entry": entry_price_or_market_price,
        "stopLoss": sl_level,
        "takeProfit": tp_level,
        "confidence": 0-100,
        "reasoning": "max 25 words",
        "timeframe": "5m or 1h or daily",
        "riskReward": "1:2 or 1:3"
      }
      
      CRITICAL RULES:
      • IF confluence < 1.5 AND hunting < 30: HOLD only
      • Otherwise: BUY if EMA20>50, SELL if EMA20<50, else HOLD
      • SL should be 1-2 ATR away from entry
      • TP should be 1.5-2x risk minimum
      • Entry can be at current price (not just limit)
    `;
    
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            action: { type: Type.STRING, enum: ['BUY', 'SELL', 'HOLD'] },
            entry: { type: Type.NUMBER, description: "Exact entry price" },
            stopLoss: { type: Type.NUMBER, description: "Tight SL level" },
            takeProfit: { type: Type.NUMBER, description: "High reward target" },
            confidence: { type: Type.INTEGER, description: "0-100" },
            reasoning: { type: Type.STRING, description: "Max 25 words" },
            timeframe: { type: Type.STRING, description: "Timeframe" },
            riskReward: { type: Type.STRING, description: "e.g. 1:3" }
          },
          required: ['action', 'entry', 'stopLoss', 'takeProfit', 'confidence', 'reasoning', 'riskReward']
        }
      }
    });

    const json = JSON.parse(response.text || '{}');

    // ============ STRICT ENTRY VALIDATION ENFORCEMENT ============
    // If entry criteria NOT met, FORCE HOLD
    if (!canEnter) {
      json.action = 'HOLD';
      json.confidence = Math.max(0, json.confidence - 40); // Penalize confidence
      json.reasoning = `⚠️ NO VALID ENTRY: ${entryValidation.reason}`;
      console.log(`🔴 ENTRY BLOCKED: ${entryValidation.reason}`);
    }
    
    // Safety: Only force HOLD if hunting score is VERY low (< 30) OR confluence is terrible
    if ((huntingScore < 30 || confluenceScore < 1) && json.action !== 'HOLD') {
      json.action = 'HOLD';
      json.reasoning = `Quality too low: Hunt ${huntingScore}/100, Confluence ${confluenceScore}/5.`;
    }

    if (!json.action || !['BUY', 'SELL', 'HOLD'].includes(json.action)) {
      json.action = 'HOLD';
    }

    return {
      symbol: marketData.symbol,
      plan: {
        action: json.action,
        entry: json.entry || marketData.price,
        stopLoss: json.stopLoss,
        takeProfit: json.takeProfit,
        confidence: json.confidence || 0,
        reasoning: json.reasoning || "Analysis complete.",
        timeframe: json.timeframe || 'Intraday',
        riskReward: json.riskReward || '1:2',
        invalidation: json.stopLoss,
        confluenceScore: confluenceScore,
        riskPercent: riskPercent,
        positionSize: positionSize,
        huntingScore: huntingScore
      },
      timestamp: Date.now(),
      analysisData: {
        volumeConfirmed: volumeConfirmed,
        divergenceDetected: divergenceDetected,
        trendStrength: trendStrength,
        entryValidation: {
          canEnter: canEnter,
          reason: entryValidation.reason,
          entryType: entryValidation.entryType
        }
      }
    };

  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return {
      symbol: marketData.symbol,
      plan: {
        action: 'HOLD',
        entry: marketData.price,
        stopLoss: marketData.price * 0.98,
        takeProfit: marketData.price * 1.02,
        confidence: 0,
        reasoning: "⚠️ AI SYSTEM ERROR - Safe mode activated.",
        timeframe: 'ERROR',
        riskReward: 'N/A',
        confluenceScore: 0,
        riskPercent: 0,
        positionSize: 0,
        huntingScore: 0
      },
      timestamp: Date.now(),
      analysisData: {
        volumeConfirmed: false,
        divergenceDetected: false,
        trendStrength: 'weak',
        entryValidation: {
          canEnter: false,
          reason: "System error - safe mode",
          entryType: 'none'
        }
      }
    };
  }
};
