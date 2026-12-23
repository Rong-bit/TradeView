import { describe, expect, it } from 'vitest';
import { Market, Transaction, TransactionType } from '../types';
import {
  assignCashDividendTxIdsToPendingRecords,
  pendingDividendMatchDistanceDays,
} from './dividendMatching';

function cashTx(
  partial: Pick<Transaction, 'id' | 'date' | 'accountId'> & Partial<Transaction>
): Transaction {
  return {
    ticker: 'BNDW',
    market: Market.US,
    type: TransactionType.CASH_DIVIDEND,
    price: 1,
    quantity: 1,
    fees: 0,
    ...partial,
  };
}

const BNDW_DEC_2026 = [
  { exDate: '2026-12-01', payDate: '2026-12-03' },
  { exDate: '2026-12-17', payDate: '2026-12-21' },
];

describe('pendingDividendMatchDistanceDays', () => {
  it('matches a cash dividend recorded on the pay date', () => {
    expect(pendingDividendMatchDistanceDays('2026-12-03', '2026-12-01', '2026-12-03')).toBe(0);
  });

  it('still sees the later December ex-date as a weaker candidate 14 days away', () => {
    expect(pendingDividendMatchDistanceDays('2026-12-03', '2026-12-17', '2026-12-21')).toBe(14);
  });
});

describe('assignCashDividendTxIdsToPendingRecords', () => {
  it('keeps the second BNDW December dividend pending after the first is recorded', () => {
    const matched = assignCashDividendTxIdsToPendingRecords(
      [cashTx({ id: 'tx-dec-1', date: '2026-12-03', accountId: 'acct-1' })],
      'BNDW',
      Market.US,
      'acct-1',
      BNDW_DEC_2026
    );
    expect([...matched]).toEqual(['2026-12-01']);
  });

  it('matches the later December dividend when only that pay date was recorded', () => {
    const matched = assignCashDividendTxIdsToPendingRecords(
      [cashTx({ id: 'tx-dec-2', date: '2026-12-21', accountId: 'acct-1' })],
      'BNDW',
      Market.US,
      'acct-1',
      BNDW_DEC_2026
    );
    expect([...matched]).toEqual(['2026-12-17']);
  });

  it('consumes both December records when both cash dividends exist', () => {
    const matched = assignCashDividendTxIdsToPendingRecords(
      [
        cashTx({ id: 'tx-dec-1', date: '2026-12-03', accountId: 'acct-1' }),
        cashTx({ id: 'tx-dec-2', date: '2026-12-21', accountId: 'acct-1' }),
      ],
      'BNDW',
      Market.US,
      'acct-1',
      BNDW_DEC_2026
    );
    expect(matched.has('2026-12-01')).toBe(true);
    expect(matched.has('2026-12-17')).toBe(true);
  });

  it('matches a Taiwan cash dividend recorded on the next-month pay date', () => {
    const matched = assignCashDividendTxIdsToPendingRecords(
      [
        cashTx({
          id: 'tx-2330',
          date: '2026-07-09',
          accountId: 'acct-tw',
          ticker: '2330',
          market: Market.TW,
        }),
      ],
      '2330',
      Market.TW,
      'acct-tw',
      [{ exDate: '2026-06-11', payDate: '2026-07-09' }]
    );
    expect([...matched]).toEqual(['2026-06-11']);
  });

  it('does not let another account consume this account pending dividend', () => {
    const matched = assignCashDividendTxIdsToPendingRecords(
      [cashTx({ id: 'tx-other', date: '2026-12-03', accountId: 'acct-2' })],
      'BNDW',
      Market.US,
      'acct-1',
      BNDW_DEC_2026
    );
    expect(matched.size).toBe(0);
  });
});
