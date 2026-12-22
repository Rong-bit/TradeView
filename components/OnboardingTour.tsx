import React, { useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../utils/i18n';
import { useUI } from '../contexts/UIContext';
import {
  tourTargetForStep,
  viewForOnboardingStep,
  type OnboardingStep,
} from '../utils/onboarding';

interface Props {
  active: boolean;
  step: OnboardingStep;
  formOpen: boolean;
  onStart: () => void;
  onSkip: () => void;
  onFinish: () => void;
  onGoToStep: () => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 8;

function readTargetRect(step: OnboardingStep): TargetRect | null {
  const target = tourTargetForStep(step);
  if (!target || typeof document === 'undefined') return null;
  const el = document.querySelector(`[data-tour="${target}"]`);
  if (!(el instanceof HTMLElement)) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return null;
  return {
    top: rect.top,
    left: rect.left,
    width: rect.width,
    height: rect.height,
  };
}

const OnboardingTour: React.FC<Props> = ({
  active,
  step,
  formOpen,
  onStart,
  onSkip,
  onFinish,
  onGoToStep,
}) => {
  const { language, view } = useUI();
  const copy = t(language).onboarding;
  const [rect, setRect] = useState<TargetRect | null>(null);

  useLayoutEffect(() => {
    if (!active || step === 'welcome' || formOpen) {
      setRect(null);
      return;
    }
    const update = () => setRect(readTargetRect(step));
    update();
    const el = document.querySelector(`[data-tour="${tourTargetForStep(step)}"]`);
    if (el instanceof HTMLElement) {
      const rectNow = el.getBoundingClientRect();
      const offscreen = rectNow.top < 72 || rectNow.bottom > window.innerHeight - 24;
      if (offscreen) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    const timer = window.setInterval(update, 400);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      window.clearInterval(timer);
    };
  }, [active, step, formOpen, view]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (active && formOpen) document.documentElement.setAttribute('data-onboarding-form', '1');
    else document.documentElement.removeAttribute('data-onboarding-form');
    return () => document.documentElement.removeAttribute('data-onboarding-form');
  }, [active, formOpen]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, onSkip]);

  if (!active || typeof document === 'undefined') return null;

  const expectedView = viewForOnboardingStep(step);
  const onExpectedView = step === 'welcome' || view === expectedView;
  const stepIndex =
    step === 'account' ? 1 : step === 'funds' ? 2 : step === 'transaction' ? 3 : step === 'dashboard' ? 4 : 0;

  const title =
    step === 'welcome'
      ? copy.welcomeTitle
      : step === 'account'
        ? copy.accountTitle
        : step === 'funds'
          ? formOpen
            ? copy.fundsFormTitle
            : copy.fundsTitle
          : step === 'transaction'
            ? formOpen
              ? copy.transactionFormTitle
              : copy.transactionTitle
            : copy.dashboardTitle;

  const body =
    step === 'welcome'
      ? copy.welcomeBody
      : step === 'account'
        ? copy.accountBody
        : step === 'funds'
          ? formOpen
            ? copy.fundsFormBody
            : copy.fundsBody
          : step === 'transaction'
            ? formOpen
              ? copy.transactionFormBody
              : copy.transactionBody
            : copy.dashboardBody;

  const hole =
    rect && !formOpen
      ? {
          top: Math.max(8, rect.top - PAD),
          left: Math.max(8, rect.left - PAD),
          width: rect.width + PAD * 2,
          height: rect.height + PAD * 2,
        }
      : null;

  const placeCardAtTop =
    !formOpen &&
    hole != null &&
    typeof window !== 'undefined' &&
    hole.top + hole.height > window.innerHeight * 0.55;

  const card = (
    <div
      className={`pointer-events-auto w-full rounded-xl border border-indigo-200 bg-white shadow-2xl dark:border-slate-600 dark:bg-slate-800 ${
        formOpen ? 'max-w-sm p-3' : 'max-w-md p-4'
      }`}
      style={{ pointerEvents: 'auto' }}
      role="dialog"
      aria-modal={step === 'welcome'}
      aria-labelledby="onboarding-title"
    >
      {step !== 'welcome' && (
        <p className="mb-1 text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-300">
          {copy.stepLabel.replace('{current}', String(stepIndex)).replace('{total}', '4')}
        </p>
      )}
      <h2 id="onboarding-title" className={`font-bold text-slate-800 dark:text-slate-100 ${formOpen ? 'text-base' : 'text-lg'}`}>
        {title}
      </h2>
      <p className={`leading-relaxed text-slate-600 dark:text-slate-300 ${formOpen ? 'mt-1 text-xs' : 'mt-2 text-sm'}`}>{body}</p>
      {!onExpectedView && (
        <button
          type="button"
          onClick={onGoToStep}
          className="mt-3 text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
        >
          {copy.goToStep}
        </button>
      )}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onSkip}
          className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          {step === 'welcome' ? copy.later : copy.skip}
        </button>
        {step === 'welcome' && (
          <button
            type="button"
            onClick={onStart}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700"
          >
            {copy.start}
          </button>
        )}
        {step === 'dashboard' && (
          <button
            type="button"
            onClick={onFinish}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700"
          >
            {copy.finish}
          </button>
        )}
      </div>
    </div>
  );

  return createPortal(
    <div
      className="pointer-events-none fixed inset-0 z-[10040]"
      style={{ pointerEvents: 'none', zIndex: 10040 }}
      data-onboarding-tour="true"
    >
      {step === 'welcome' && (
        <div
          className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-slate-900/50 p-4"
          style={{ pointerEvents: 'auto', backgroundColor: 'rgba(15, 23, 42, 0.5)' }}
        >
          {card}
        </div>
      )}

      {step !== 'welcome' && !formOpen && hole && (
        <>
          <div className="pointer-events-none absolute bg-slate-900/45" style={{ pointerEvents: 'none', backgroundColor: 'rgba(15, 23, 42, 0.45)', top: 0, left: 0, right: 0, height: hole.top }} />
          <div
            className="pointer-events-none absolute bg-slate-900/45"
            style={{ pointerEvents: 'none', backgroundColor: 'rgba(15, 23, 42, 0.45)', top: hole.top, left: 0, width: hole.left, height: hole.height }}
          />
          <div
            className="pointer-events-none absolute bg-slate-900/45"
            style={{
              pointerEvents: 'none',
              backgroundColor: 'rgba(15, 23, 42, 0.45)',
              top: hole.top,
              left: hole.left + hole.width,
              right: 0,
              height: hole.height,
            }}
          />
          <div
            className="pointer-events-none absolute bg-slate-900/45"
            style={{ pointerEvents: 'none', backgroundColor: 'rgba(15, 23, 42, 0.45)', top: hole.top + hole.height, left: 0, right: 0, bottom: 0 }}
          />
          <div
            className="pointer-events-none absolute rounded-xl ring-2 ring-indigo-400 ring-offset-2 ring-offset-transparent"
            style={{ top: hole.top, left: hole.left, width: hole.width, height: hole.height }}
          />
        </>
      )}

      {step !== 'welcome' && !formOpen && !hole && (
        <div className="pointer-events-none absolute inset-0 bg-slate-900/25" />
      )}

      {step !== 'welcome' && (
        <div
          className={`absolute flex px-3 ${
            formOpen || placeCardAtTop
              ? 'top-3 left-0 right-0 justify-center'
              : 'bottom-3 left-0 right-0 justify-center sm:bottom-6'
          }`}
          style={{
            paddingTop: formOpen || placeCardAtTop ? 'env(safe-area-inset-top, 0px)' : undefined,
            paddingBottom: formOpen || placeCardAtTop ? undefined : 'env(safe-area-inset-bottom, 0px)',
          }}
        >
          {card}
        </div>
      )}
    </div>,
    document.body
  );
};

export default OnboardingTour;
