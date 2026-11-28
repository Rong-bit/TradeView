export type HoldingQuoteVisual =
  | { kind: 'limit'; state: 'up' | 'down' }
  | { kind: 'tone'; tone: 'up' | 'down' | 'flat' };

/**
 * 持股表現價外觀：漲跌停色塊優先；否則依今日漲跌（先四捨五入到小數 2 位）決定綠／紅／黑。
 */
export function resolveHoldingQuoteVisual(
  dailyChange: number | null | undefined,
  limitState?: 'up' | 'down' | null,
): HoldingQuoteVisual {
  if (limitState === 'up' || limitState === 'down') {
    return { kind: 'limit', state: limitState };
  }
  if (dailyChange === undefined || dailyChange === null || !Number.isFinite(dailyChange)) {
    return { kind: 'tone', tone: 'flat' };
  }
  const rounded = Number(dailyChange.toFixed(2));
  if (rounded > 0) return { kind: 'tone', tone: 'up' };
  if (rounded < 0) return { kind: 'tone', tone: 'down' };
  return { kind: 'tone', tone: 'flat' };
}
