import { useCallback, useEffect, useMemo, useState } from 'react';
import type { View } from '../contexts/UIContext';
import {
  readOnboardingRecord,
  resolveOnboardingStep,
  shouldAutoOpenOnboardingView,
  shouldAutoStartOnboarding,
  viewForOnboardingStep,
  writeOnboardingRecord,
  type OnboardingRecord,
  type OnboardingStep,
} from '../utils/onboarding';

interface Params {
  userPrefix: string | undefined;
  dataReady: boolean;
  accountCount: number;
  cashFlowCount: number;
  transactionCount: number;
  setView: (view: View) => void;
}

export function useOnboarding({
  userPrefix,
  dataReady,
  accountCount,
  cashFlowCount,
  transactionCount,
  setView,
}: Params) {
  const counts = useMemo(
    () => ({ accountCount, cashFlowCount, transactionCount }),
    [accountCount, cashFlowCount, transactionCount]
  );

  const [record, setRecord] = useState<OnboardingRecord | null>(null);
  const [hydratedPrefix, setHydratedPrefix] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!userPrefix || !dataReady) {
      setRecord(null);
      setHydratedPrefix(undefined);
      return;
    }
    setRecord(readOnboardingRecord(userPrefix));
    setHydratedPrefix(userPrefix);
  }, [userPrefix, dataReady]);

  const persist = useCallback(
    (next: OnboardingRecord) => {
      setRecord(next);
      writeOnboardingRecord(userPrefix, next);
    },
    [userPrefix]
  );

  const hydrated = Boolean(userPrefix && dataReady && hydratedPrefix === userPrefix);
  const active = hydrated && record?.status === 'active';
  const step = record?.step ?? 'welcome';

  useEffect(() => {
    if (!hydrated || !userPrefix) return;
    if (record) return;
    if (
      shouldAutoStartOnboarding({
        dataReady: true,
        record: null,
        counts,
      })
    ) {
      persist({ status: 'active', step: 'welcome' });
    }
  }, [hydrated, userPrefix, record, counts, persist]);

  useEffect(() => {
    if (!active || !record || record.step === 'welcome') return;
    const nextStep = resolveOnboardingStep(counts, record.step);
    if (nextStep !== record.step) {
      persist({ status: 'active', step: nextStep });
      if (shouldAutoOpenOnboardingView(nextStep)) setView(viewForOnboardingStep(nextStep));
    }
  }, [active, record, counts, persist, setView]);

  const startTour = useCallback(
    (fromReplay = false) => {
      const startStep: OnboardingStep = fromReplay
        ? 'welcome'
        : resolveOnboardingStep(counts, 'account');
      persist({ status: 'active', step: fromReplay ? 'welcome' : startStep });
      if (fromReplay) setView('dashboard');
      else if (shouldAutoOpenOnboardingView(startStep)) setView(viewForOnboardingStep(startStep));
    },
    [counts, persist, setView]
  );

  const beginSteps = useCallback(() => {
    const nextStep = resolveOnboardingStep(counts, 'account');
    persist({ status: 'active', step: nextStep });
    if (shouldAutoOpenOnboardingView(nextStep)) setView(viewForOnboardingStep(nextStep));
  }, [counts, persist, setView]);

  const skipTour = useCallback(() => {
    persist({ status: 'skipped', step });
  }, [persist, step]);

  const completeTour = useCallback(() => {
    persist({ status: 'completed', step: 'dashboard' });
    setView('dashboard');
  }, [persist, setView]);

  const goToCurrentStep = useCallback(() => {
    setView(viewForOnboardingStep(step));
  }, [setView, step]);

  return {
    active,
    step,
    showStartSetup: hydrated && accountCount === 0 && !active,
    startTour: () => startTour(false),
    replayTour: () => startTour(true),
    beginSteps,
    skipTour,
    completeTour,
    goToCurrentStep,
  };
}
