import { Position, Signal, Indicators } from '../types';
import { calculateIndicators } from '../utils/indicators';

interface PositionMonitor {
  position: Position;
  entrySignal: Signal;
  currentPrice: number;
  pnlPercent: number;
  pnlUsd: number;
  status: 'keeping' | 'winning' | 'warning' | 'take_profit' | 'critical';
  message: string; // 3 words max
  recommendation: string;
  confidence: number;
  indicators: Indicators | null;
  timeHeld: number; // milliseconds
}

// SCALP-OPTIMIZED: Simple aggressive 1-min scalping logic
export const monitorPosition = (
  position: Position,
  currentPrice: number,
  entrySignal: Signal,
  indicators: Indicators | null,
  balance: number
): PositionMonitor => {
  const timeHeld = Date.now() - position.timestamp;
  const pnlUsd = position.type === 'LONG' 
    ? (currentPrice - position.entryPrice) * (position.size / position.entryPrice)
    : (position.entryPrice - currentPrice) * (position.size / position.entryPrice);
  
  const pnlPercent = (pnlUsd / position.size) * 100;

  const sl = entrySignal.plan.stopLoss;
  const tp = entrySignal.plan.takeProfit;
  
  const distToSL = Math.abs(currentPrice - sl);
  const distToTP = Math.abs(currentPrice - tp);

  // Update peak PnL
  if (!position.peakPnL || pnlPercent > position.peakPnL) {
    position.peakPnL = pnlPercent;
  }

  let status: PositionMonitor['status'] = 'keeping';
  let message = 'Keep holding';
  let recommendation = 'Monitoring...';
  let confidence = 50;

  // ===== SCALP RULES (Fast exits) =====

  // Rule 1: Hard stop loss hit
  if (pnlPercent <= -2) {
    status = 'critical';
    message = 'Cut loss!';
    recommendation = 'Stop hit - exit immediately';
    confidence = 99;
  }
  
  // Rule 2: Take profit hit (exit aggressively)
  else if (pnlPercent >= 0.8) {
    status = 'take_profit';
    message = 'Exit now!';
    recommendation = 'Target hit - bank profit';
    confidence = 95;
  }

  // Rule 3: Even 0.3%+ profit after 30s - EXIT (scalp rule)
  else if (timeHeld > 30000 && pnlPercent >= 0.3) {
    status = 'take_profit';
    message = 'Bank it!';
    recommendation = '30s+ held + 0.3%+ - take quick win';
    confidence = 85;
  }

  // Rule 4: Small loss after 20s - get out (don't hold)
  else if (timeHeld > 20000 && pnlPercent < -0.2) {
    status = 'critical';
    message = 'Exit fast!';
    recommendation = 'Early loss - don\'t hold losers';
    confidence = 80;
  }

  // Rule 5: Reached profit target TP
  else if (currentPrice >= tp * 0.95 && currentPrice <= tp * 1.05) {
    status = 'take_profit';
    message = 'At target!';
    recommendation = 'Price at TP zone - exit';
    confidence = 90;
  }

  // Rule 6: Price past SL? (should have exited already)
  else if (
    (position.type === 'LONG' && currentPrice < sl * 1.01) ||
    (position.type === 'SHORT' && currentPrice > sl * 0.99)
  ) {
    status = 'critical';
    message = 'Exit NOW!';
    recommendation = 'Price near/below SL - emergency exit';
    confidence = 98;
  }

  // Rule 7: Early small win 0.1-0.3% - consider exit
  else if (pnlPercent >= 0.1 && pnlPercent < 0.3 && timeHeld > 15000) {
    status = 'winning';
    message = 'Take profit';
    recommendation = 'Small scalp win - exit now';
    confidence = 75;
  }

  // Rule 8: No movement after 10s - exit (bad entry)
  else if (timeHeld > 10000 && Math.abs(pnlPercent) < 0.05) {
    status = 'warning';
    message = 'Exit stale';
    recommendation = 'No momentum - bad entry';
    confidence = 70;
  }

  // Rule 9: Drawdown from peak > 0.5% - exit (protect gains)
  else if (position.peakPnL && (position.peakPnL - pnlPercent) > 0.5) {
    status = 'warning';
    message = 'Exit fade';
    recommendation = 'Lost momentum from peak';
    confidence = 72;
  }

  // Rule 10: Position held > 2 minutes - just take anything positive
  else if (timeHeld > 120000 && pnlPercent > -0.5) {
    status = 'keeping';
    message = 'Close soon';
    recommendation = '2min+ held - exit next profit';
    confidence = 60;
  }

  else {
    status = 'keeping';
    message = 'Keep holding';
    recommendation = 'Waiting for exit signal';
    confidence = 45;
  }

  return {
    position,
    entrySignal,
    currentPrice,
    pnlPercent: Math.round(pnlPercent * 100) / 100,
    pnlUsd: Math.round(pnlUsd * 100) / 100,
    status,
    message,
    recommendation,
    confidence: Math.round(confidence),
    indicators,
    timeHeld
  };
};

// Generate color-coded log with emoji
export const formatPositionLog = (monitor: PositionMonitor): string => {
  const emoji = {
    'keeping': '⚪',
    'winning': '🟢',
    'warning': '🟡',
    'take_profit': '💰',
    'critical': '🔴'
  }[monitor.status];

  const type = monitor.position.type === 'LONG' ? '📈 LONG' : '📉 SHORT';
  const pnlColor = monitor.pnlPercent >= 0 ? '🟢' : '🔴';
  const time = `${Math.floor(monitor.timeHeld / 1000)}s`;

  return `${emoji} ${type} | Entry: $${monitor.entrySignal.plan.entry.toFixed(2)} | Current: $${monitor.currentPrice.toFixed(2)} | ${pnlColor} ${monitor.pnlPercent.toFixed(2)}% | ${time} | ${monitor.message}`;
};

// Get action recommendation
export const getPositionAction = (monitor: PositionMonitor): 'HOLD' | 'EXIT' | 'SCALE_OUT' => {
  if (monitor.status === 'critical' || monitor.status === 'take_profit') {
    return 'EXIT';
  }
  if (monitor.status === 'warning' && monitor.confidence > 70) {
    return 'EXIT';  // For scalping, exit on warning
  }
  return 'HOLD';
};
