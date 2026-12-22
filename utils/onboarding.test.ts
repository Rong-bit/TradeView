import { describe, expect, it } from 'vitest';
import {
  parseOnboardingRecord,
  menuTourTargetForStep,
  needsMenuGuide,
  tourTargetForStep,
  resolveOnboardingStep,
  shouldAutoStartOnboarding,
} from './onboarding';

const empty = { accountCount: 0, cashFlowCount: 0, transactionCount: 0 };

describe('shouldAutoStartOnboarding', () => {
  it('waits until portfolio data is ready', () => {
    expect(
      shouldAutoStartOnboarding({ dataReady: false, record: null, counts: empty })
    ).toBe(false);
  });

  it('starts for a new user with no records', () => {
    expect(
      shouldAutoStartOnboarding({ dataReady: true, record: null, counts: empty })
    ).toBe(true);
  });

  it('does not interrupt users who already skipped, completed, or have data', () => {
    expect(
      shouldAutoStartOnboarding({
        dataReady: true,
        record: { status: 'skipped', step: 'account' },
        counts: empty,
      })
    ).toBe(false);
    expect(
      shouldAutoStartOnboarding({
        dataReady: true,
        record: { status: 'completed', step: 'dashboard' },
        counts: empty,
      })
    ).toBe(false);
    expect(
      shouldAutoStartOnboarding({
        dataReady: true,
        record: null,
        counts: { accountCount: 1, cashFlowCount: 0, transactionCount: 0 },
      })
    ).toBe(false);
  });

  it('resumes an active tour even after the first records exist', () => {
    expect(
      shouldAutoStartOnboarding({
        dataReady: true,
        record: { status: 'active', step: 'funds' },
        counts: { accountCount: 1, cashFlowCount: 0, transactionCount: 0 },
      })
    ).toBe(true);
  });
});

describe('resolveOnboardingStep', () => {
  it('keeps the welcome step until the user starts', () => {
    expect(resolveOnboardingStep(empty, 'welcome')).toBe('welcome');
  });

  it('advances from accounts to funds, transactions, then dashboard', () => {
    expect(resolveOnboardingStep(empty, 'account')).toBe('account');
    expect(
      resolveOnboardingStep({ accountCount: 1, cashFlowCount: 0, transactionCount: 0 }, 'account')
    ).toBe('funds');
    expect(
      resolveOnboardingStep({ accountCount: 1, cashFlowCount: 1, transactionCount: 0 }, 'funds')
    ).toBe('transaction');
    expect(
      resolveOnboardingStep({ accountCount: 1, cashFlowCount: 1, transactionCount: 1 }, 'transaction')
    ).toBe('dashboard');
  });
});

describe('needsMenuGuide', () => {
  it('asks for the menu until the matching page is open', () => {
    expect(needsMenuGuide('account', 'dashboard')).toBe(true);
    expect(needsMenuGuide('account', 'accounts')).toBe(false);
    expect(needsMenuGuide('funds', 'accounts')).toBe(true);
    expect(needsMenuGuide('funds', 'funds')).toBe(false);
    expect(needsMenuGuide('transaction', 'funds')).toBe(true);
    expect(needsMenuGuide('transaction', 'history')).toBe(false);
    expect(needsMenuGuide('dashboard', 'history')).toBe(true);
    expect(needsMenuGuide('dashboard', 'dashboard')).toBe(false);
    expect(needsMenuGuide('welcome', 'dashboard')).toBe(false);
  });

  it('points the dashboard step at the menu button', () => {
    expect(tourTargetForStep('dashboard')).toBe('menu-toggle');
  });

  it('points each step at its menu item', () => {
    expect(menuTourTargetForStep('account')).toBe('menu-accounts');
    expect(menuTourTargetForStep('funds')).toBe('menu-funds');
    expect(menuTourTargetForStep('transaction')).toBe('menu-history');
    expect(menuTourTargetForStep('dashboard')).toBe('menu-dashboard');
  });
});

describe('parseOnboardingRecord', () => {
  it('accepts a stored record and ignores invalid data', () => {
    expect(parseOnboardingRecord('{"status":"active","step":"funds"}')).toEqual({
      status: 'active',
      step: 'funds',
    });
    expect(parseOnboardingRecord('{"status":"nope","step":"funds"}')).toBeNull();
    expect(parseOnboardingRecord('not-json')).toBeNull();
  });
});
