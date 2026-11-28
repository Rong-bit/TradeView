import { Market } from '../types';

export type LimitState = 'up' | 'down' | null;

/** 有固定／可估算每日漲跌停的市場（第一版；CN/SZ 實際幅度看代號） */
const PERCENT_LIMIT_MARKETS: Partial<Record<Market, number>> = {
  [Market.TW]: 10,
  [Market.CN]: 10,
  [Market.SZ]: 10,
  [Market.SA]: 10,
  [Market.KR]: 30,
};

function toMarket(market: string | Market): Market | null {
  const m = String(market).toUpperCase();
  if ((Object.values(Market) as string[]).includes(m)) return m as Market;
  return null;
}

/** 抽取 A 股 6 位數字代號 */
export function cnAShareCode(ticker: string): string {
  const digits = String(ticker).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length >= 6) return digits.slice(-6);
  return digits.padStart(6, '0');
}

/**
 * 陸股（滬／深）依代號估算當日漲跌停幅度（%）。
 * - 科創 688/689、創業板 300/301 → 20%
 * - 代號或名稱含 ST / *ST → 5%（Yahoo 純數字代號時無法辨識）
 * - 其餘主板等 → 10%
 */
export function cnAShareDailyLimitPercent(ticker?: string): number {
  if (!ticker) return 10;
  const base = String(ticker).trim().toUpperCase().split('.')[0] ?? '';
  if (/^\*?ST/.test(base) || base.includes('*ST')) return 5;

  const code = cnAShareCode(ticker);
  if (code.startsWith('688') || code.startsWith('689')) return 20;
  if (code.startsWith('300') || code.startsWith('301')) return 20;
  return 10;
}

/** 台股常見最小跳動點（簡化） */
export function twTickSize(price: number): number {
  if (!Number.isFinite(price) || price <= 0) return 0.01;
  if (price < 10) return 0.01;
  if (price < 50) return 0.05;
  if (price < 100) return 0.1;
  if (price < 500) return 0.5;
  if (price < 1000) return 1;
  return 5;
}

function roundToTick(price: number, tick: number): number {
  if (!Number.isFinite(price) || tick <= 0) return price;
  return Math.round(price / tick) * tick;
}

/** 觸及上限：允許極小浮點／跳動誤差，但不可到「整檔跳動」以免接近漲停被誤判 */
function atOrAboveLimit(price: number, limit: number, tick: number): boolean {
  if (!Number.isFinite(price) || !Number.isFinite(limit) || limit <= 0) return false;
  const tol = Math.max((tick > 0 ? tick : 0) * 0.05, limit * 1e-8, 1e-6);
  return price >= limit - tol;
}

function atOrBelowLimit(price: number, limit: number, tick: number): boolean {
  if (!Number.isFinite(price) || !Number.isFinite(limit) || limit <= 0) return false;
  const tol = Math.max((tick > 0 ? tick : 0) * 0.05, limit * 1e-8, 1e-6);
  return price <= limit + tol;
}

function percentLimitForMarket(market: Market, ticker?: string): number | null {
  if (market === Market.CN || market === Market.SZ) {
    return cnAShareDailyLimitPercent(ticker);
  }
  const pct = PERCENT_LIMIT_MARKETS[market];
  return pct == null ? null : pct;
}

/**
 * 判斷現價是否觸及該市場當日漲停／跌停。
 * 第一版僅對 TW／CN／SZ／KR／SA 有意義（日股規則複雜，暫不做）；其餘市場回傳 null。
 */
export function detectLimitState(params: {
  market: string | Market;
  price: number;
  previousClose?: number;
  /** 交易所公布之上限（如 TWSE `u`） */
  limitUp?: number;
  /** 交易所公布之下限（如 TWSE `w`） */
  limitDown?: number;
  /** 陸股用來區分 5%／10%／20% 板塊 */
  ticker?: string;
}): LimitState {
  const market = toMarket(params.market);
  if (!market) return null;

  const price = params.price;
  if (!Number.isFinite(price) || price <= 0) return null;

  const prev = params.previousClose;
  const hasPrev = prev !== undefined && Number.isFinite(prev) && prev > 0;

  if (market === Market.TW) {
    const tick = hasPrev ? twTickSize(prev!) : twTickSize(price);
    const limitUp =
      params.limitUp !== undefined && Number.isFinite(params.limitUp) && params.limitUp > 0
        ? params.limitUp
        : hasPrev
          ? roundToTick(prev! * 1.1, tick)
          : undefined;
    const limitDown =
      params.limitDown !== undefined && Number.isFinite(params.limitDown) && params.limitDown > 0
        ? params.limitDown
        : hasPrev
          ? roundToTick(prev! * 0.9, tick)
          : undefined;
    if (limitUp !== undefined && atOrAboveLimit(price, limitUp, tick)) return 'up';
    if (limitDown !== undefined && atOrBelowLimit(price, limitDown, tick)) return 'down';
    return null;
  }

  const pctLimit = percentLimitForMarket(market, params.ticker);
  if (pctLimit == null || !hasPrev) return null;

  const changePct = ((price - prev!) / prev!) * 100;
  // 容許報價小數／跳動造成略低於名義幅度
  const threshold = pctLimit * 0.99;
  if (changePct >= threshold) return 'up';
  if (changePct <= -threshold) return 'down';
  return null;
}

export function marketSupportsDailyLimit(market: string | Market): boolean {
  const m = toMarket(market);
  if (!m) return false;
  return PERCENT_LIMIT_MARKETS[m] != null;
}
