import { describe, expect, it } from 'vitest';
import { Market } from '../types';
import {
  cnAShareDailyLimitPercent,
  detectLimitState,
  twTickSize,
} from './priceLimitState';

describe('detectLimitState', () => {
  it('TW: uses exchange limitUp/limitDown when provided', () => {
    expect(
      detectLimitState({ market: Market.TW, price: 110, previousClose: 100, limitUp: 110, limitDown: 90 })
    ).toBe('up');
    expect(
      detectLimitState({ market: Market.TW, price: 90, previousClose: 100, limitUp: 110, limitDown: 90 })
    ).toBe('down');
    expect(
      detectLimitState({ market: Market.TW, price: 105, previousClose: 100, limitUp: 110, limitDown: 90 })
    ).toBeNull();
    // 接近但未觸及（一個跳動點）不應誤判
    expect(
      detectLimitState({ market: Market.TW, price: 109.5, previousClose: 100, limitUp: 110, limitDown: 90 })
    ).toBeNull();
  });

  it('TW: falls back to ±10% of previous close', () => {
    expect(detectLimitState({ market: Market.TW, price: 110, previousClose: 100 })).toBe('up');
    expect(detectLimitState({ market: Market.TW, price: 90, previousClose: 100 })).toBe('down');
  });

  it('CN/SZ main board ±10%, SA ±10%, KR ±30%', () => {
    expect(
      detectLimitState({ market: Market.CN, ticker: '600519', price: 11, previousClose: 10 })
    ).toBe('up');
    expect(
      detectLimitState({ market: Market.SZ, ticker: '000001', price: 9, previousClose: 10 })
    ).toBe('down');
    expect(detectLimitState({ market: Market.SA, price: 11, previousClose: 10 })).toBe('up');
    expect(detectLimitState({ market: Market.KR, price: 130, previousClose: 100 })).toBe('up');
    expect(detectLimitState({ market: Market.KR, price: 70, previousClose: 100 })).toBe('down');
    expect(detectLimitState({ market: Market.KR, price: 120, previousClose: 100 })).toBeNull();
  });

  it('CN STAR / SZ ChiNext use ±20% (no false limit at +12%)', () => {
    expect(
      detectLimitState({ market: Market.CN, ticker: '688981', price: 112, previousClose: 100 })
    ).toBeNull();
    expect(
      detectLimitState({ market: Market.CN, ticker: '688981.SS', price: 120, previousClose: 100 })
    ).toBe('up');
    expect(
      detectLimitState({ market: Market.SZ, ticker: '300750', price: 112, previousClose: 100 })
    ).toBeNull();
    expect(
      detectLimitState({ market: Market.SZ, ticker: '301234', price: 80, previousClose: 100 })
    ).toBe('down');
  });

  it('CN ST ticker uses ±5%', () => {
    expect(
      detectLimitState({ market: Market.CN, ticker: 'ST600000', price: 105, previousClose: 100 })
    ).toBe('up');
    expect(
      detectLimitState({ market: Market.SZ, ticker: '*ST000001', price: 95, previousClose: 100 })
    ).toBe('down');
    // 未達 5% 不標；超過 5%（實務上不會成交）仍視為觸板
    expect(
      detectLimitState({ market: Market.CN, ticker: 'ST600000', price: 103, previousClose: 100 })
    ).toBeNull();
    expect(
      detectLimitState({ market: Market.CN, ticker: 'ST600000', price: 108, previousClose: 100 })
    ).toBe('up');
  });

  it('JP/US/HK: first version does not mark limit', () => {
    expect(detectLimitState({ market: Market.JP, price: 1300, previousClose: 1000 })).toBeNull();
    expect(detectLimitState({ market: Market.US, price: 200, previousClose: 100 })).toBeNull();
    expect(detectLimitState({ market: Market.HK, price: 50, previousClose: 100 })).toBeNull();
  });

  it('twTickSize covers common bands', () => {
    expect(twTickSize(5)).toBe(0.01);
    expect(twTickSize(20)).toBe(0.05);
    expect(twTickSize(80)).toBe(0.1);
    expect(twTickSize(200)).toBe(0.5);
    expect(twTickSize(800)).toBe(1);
    expect(twTickSize(1500)).toBe(5);
  });

  it('cnAShareDailyLimitPercent classifies boards', () => {
    expect(cnAShareDailyLimitPercent('600519')).toBe(10);
    expect(cnAShareDailyLimitPercent('688981.SS')).toBe(20);
    expect(cnAShareDailyLimitPercent('300750.SZ')).toBe(20);
    expect(cnAShareDailyLimitPercent('ST600000')).toBe(5);
  });
});
