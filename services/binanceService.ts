
import { TickerData, MarketItem, Kline } from '../types';

const WS_URL = 'wss://fstream.binance.com/ws/!ticker@arr';
const REST_URL = 'https://fapi.binance.com/fapi/v1';

export class BinanceService {
  private ws: WebSocket | null = null;
  private subscribers: ((data: MarketItem[]) => void)[] = [];

  connect() {
    if (this.ws) {
      this.ws.close();
    }

    this.ws = new WebSocket(WS_URL);

    this.ws.onopen = () => {
      console.log('Connected to Binance Futures Stream');
    };

    this.ws.onmessage = (event) => {
      try {
        const rawData: TickerData[] = JSON.parse(event.data);
        
        // We now accept all USDT pairs but the UI will filter them
        const processedData: MarketItem[] = rawData
          .filter(t => t.s.endsWith('USDT')) 
          .map(t => ({
            symbol: t.s,
            price: parseFloat(t.c),
            change: parseFloat(t.P),
            volume: parseFloat(t.v), // Quote volume
            high: parseFloat(t.h),
            low: parseFloat(t.l)
          }));

        if (processedData.length > 0) {
          this.subscribers.forEach(callback => callback(processedData));
        }
      } catch (error) {
        console.error('Error parsing WS data', error);
      }
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket Error', error);
    };

    this.ws.onclose = () => {
      console.log('WebSocket Disconnected. Reconnecting in 5s...');
      setTimeout(() => this.connect(), 5000);
    };
  }

  async fetchKlines(symbol: string, interval: string = '15m', limit: number = 500): Promise<Kline[]> {
    try {
      const response = await fetch(`${REST_URL}/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`);
      if (!response.ok) throw new Error('Failed to fetch klines');
      return await response.json();
    } catch (error) {
      console.error('Fetch Klines Error:', error);
      return [];
    }
  }

  subscribe(callback: (data: MarketItem[]) => void) {
    this.subscribers.push(callback);
    return () => {
      this.subscribers = this.subscribers.filter(cb => cb !== callback);
    };
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

export const binanceService = new BinanceService();
