export type OnboardingStatus = 'active' | 'skipped' | 'completed';

export type OnboardingStep = 'welcome' | 'account' | 'funds' | 'transaction' | 'dashboard';

export interface OnboardingRecord {
  status: OnboardingStatus;
  step: OnboardingStep;
}

export interface OnboardingCounts {
  accountCount: number;
  cashFlowCount: number;
  transactionCount: number;
}

export const ONBOARDING_STEPS: OnboardingStep[] = [
  'welcome',
  'account',
  'funds',
  'transaction',
  'dashboard',
];

export function onboardingStorageKey(userPrefix: string): string {
  return `${userPrefix}_onboarding`;
}

export function hasPortfolioSetupData(counts: OnboardingCounts): boolean {
  return counts.accountCount > 0 || counts.cashFlowCount > 0 || counts.transactionCount > 0;
}

export function parseOnboardingRecord(raw: string | null): OnboardingRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<OnboardingRecord>;
    if (
      parsed &&
      (parsed.status === 'active' || parsed.status === 'skipped' || parsed.status === 'completed') &&
      isOnboardingStep(parsed.step)
    ) {
      return { status: parsed.status, step: parsed.step };
    }
  } catch {
    return null;
  }
  return null;
}

export function isOnboardingStep(value: unknown): value is OnboardingStep {
  return (
    value === 'welcome' ||
    value === 'account' ||
    value === 'funds' ||
    value === 'transaction' ||
    value === 'dashboard'
  );
}

export function readOnboardingRecord(userPrefix: string | undefined): OnboardingRecord | null {
  if (!userPrefix || typeof localStorage === 'undefined') return null;
  return parseOnboardingRecord(localStorage.getItem(onboardingStorageKey(userPrefix)));
}

export function writeOnboardingRecord(userPrefix: string | undefined, record: OnboardingRecord): void {
  if (!userPrefix || typeof localStorage === 'undefined') return;
  localStorage.setItem(onboardingStorageKey(userPrefix), JSON.stringify(record));
}

/** 資料尚未從本機讀入前，不可判斷是否為新使用者。 */
export function shouldAutoStartOnboarding(input: {
  dataReady: boolean;
  record: OnboardingRecord | null;
  counts: OnboardingCounts;
}): boolean {
  if (!input.dataReady) return false;
  if (input.record?.status === 'skipped' || input.record?.status === 'completed') return false;
  if (input.record?.status === 'active') return true;
  return !hasPortfolioSetupData(input.counts);
}

/** 依目前資料決定引導應停在哪一步。歡迎頁只在尚未開始操作時保留。 */
export function resolveOnboardingStep(
  counts: OnboardingCounts,
  currentStep: OnboardingStep = 'welcome'
): OnboardingStep {
  if (currentStep === 'welcome') return 'welcome';
  if (counts.accountCount <= 0) return 'account';
  if (counts.cashFlowCount <= 0) return 'funds';
  if (counts.transactionCount <= 0) return 'transaction';
  return 'dashboard';
}

export function viewForOnboardingStep(step: OnboardingStep): 'dashboard' | 'accounts' | 'funds' | 'history' {
  if (step === 'account') return 'accounts';
  if (step === 'funds') return 'funds';
  if (step === 'transaction') return 'history';
  return 'dashboard';
}

/** 尚未在這一步的頁面時，先引導打開選單。 */
export function needsMenuGuide(step: OnboardingStep, view: string): boolean {
  return step !== 'welcome' && view !== viewForOnboardingStep(step);
}

export function menuTourTargetForStep(step: OnboardingStep): string | null {
  if (step === 'account') return 'menu-accounts';
  if (step === 'funds') return 'menu-funds';
  if (step === 'transaction') return 'menu-history';
  if (step === 'dashboard') return 'menu-dashboard';
  return null;
}

export function tourTargetForStep(step: OnboardingStep): string | null {
  if (step === 'account') return 'account-form';
  if (step === 'funds') return 'funds-add';
  if (step === 'transaction') return 'history-add';
  if (step === 'dashboard') return 'dashboard-heading';
  return null;
}
