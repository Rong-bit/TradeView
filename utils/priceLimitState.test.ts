import { describe, expect, it } from 'vitest';
import { Market } from '../types';
import { detectLimitState, twTickSize } from './priceLimitState';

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

  it('CN/SZ/SA: ±10%, KR: ±30%', () => {
    expect(detectLimitState({ market: Market.CN, price: 11, previousClose: 10 })).toBe('up');
    expect(detectLimitState({ market: Market.SZ, price: 9, previousClose: 10 })).toBe('down');
    expect(detectLimitState({ market: Market.SA, price: 11, previousClose: 10 })).toBe('up');
    expect(detectLimitState({ market: Market.KR, price: 130, previousClose: 100 })).toBe('up');
    expect(detectLimitState({ market: Market.KR, price: 70, previousClose: 100 })).toBe('down');
    expect(detectLimitState({ market: Market.KR, price: 120, previousClose: 100 })).toBeNull();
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
});
