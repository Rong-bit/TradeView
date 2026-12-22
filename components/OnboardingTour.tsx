import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../utils/i18n';
import { useUI } from '../contexts/UIContext';
import {
  menuTourTargetForStep,
  needsMenuGuide,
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

const PAD = 6;

const FORM_ACTION_LABELS = new Set(['確認執行', '確認儲存', '儲存交易', '更新記錄', '更新交易']);

function readVisualViewport() {
  if (typeof window === 'undefined') return { offsetTop: 0, height: 0, bottomGap: 0 };
  const viewport = window.visualViewport;
  if (!viewport) return { offsetTop: 0, height: window.innerHeight, bottomGap: 0 };
  return {
    offsetTop: Math.round(viewport.offsetTop),
    height: Math.round(viewport.height),
    bottomGap: Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)),
  };
}

function formOverlays(): HTMLElement[] {
  if (typeof document === 'undefined') return [];
  return Array.from(document.querySelectorAll('.fixed.inset-0.z-50, .fixed.inset-0.z-\\[60\\]')).filter(
    (node): node is HTMLElement => node instanceof HTMLElement
  );
}

function clearFormOverlayStyles() {
  for (const overlay of formOverlays()) {
    overlay.style.removeProperty('top');
    overlay.style.removeProperty('height');
    overlay.style.removeProperty('bottom');
    overlay.style.removeProperty('padding-bottom');
    overlay.style.removeProperty('align-items');
    const card = overlay.firstElementChild;
    if (card instanceof HTMLElement) card.style.removeProperty('max-height');
  }
}

function fitFormOverlays(offsetTop: number, visibleHeight: number, reserved: number) {
  for (const overlay of formOverlays()) {
    overlay.style.top = `${offsetTop}px`;
    overlay.style.height = `${visibleHeight}px`;
    overlay.style.bottom = 'auto';
    overlay.style.paddingBottom = `${reserved}px`;
    overlay.style.alignItems = 'flex-start';
    const card = overlay.firstElementChild;
    if (card instanceof HTMLElement) {
      card.style.maxHeight = `${Math.max(180, visibleHeight - reserved - 8)}px`;
    }
  }
}

function actionButtonOverlap(barTop: number): number {
  let overlap = 0;
  for (const button of Array.from(document.querySelectorAll('button'))) {
    const label = button.textContent?.trim() ?? '';
    if (!FORM_ACTION_LABELS.has(label)) continue;
    const rect = button.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) continue;
    overlap = Math.max(overlap, rect.bottom - (barTop - 10));
  }
  return overlap;
}

function menuIsOpen(): boolean {
  return typeof document !== 'undefined' && document.querySelector('[data-mobile-menu="true"]') instanceof HTMLElement;
}

function tourTargetForGuide(step: OnboardingStep, view: string, menuOpen: boolean): string | null {
  if (needsMenuGuide(step, view)) return menuOpen ? menuTourTargetForStep(step) : 'menu-toggle';
  return tourTargetForStep(step);
}

function revealMenuTarget(target: string | null) {
  if (!target || typeof document === 'undefined') return;
  const el = document.querySelector(`[data-tour="${target}"]`);
  if (!(el instanceof HTMLElement)) return;
  const panel = el.closest('[data-onboarding-menu-panel="true"]');
  const list = el.parentElement;
  const scroller =
    panel instanceof HTMLElement && panel.scrollHeight > panel.clientHeight + 1
      ? panel
      : list;
  if (!(scroller instanceof HTMLElement)) return;
  const elRect = el.getBoundingClientRect();
  const scrollerRect = scroller.getBoundingClientRect();
  const bar = document.querySelector('[data-onboarding-tour="true"] [role="dialog"]');
  const barTop = bar instanceof HTMLElement ? bar.getBoundingClientRect().top : scrollerRect.bottom;
  const visibleBottom = Math.min(scrollerRect.bottom, barTop) - 4;
  if (elRect.top >= scrollerRect.top + 4 && elRect.bottom <= visibleBottom) return;
  const delta =
    elRect.top < scrollerRect.top + 4
      ? elRect.top - scrollerRect.top - 8
      : elRect.bottom - visibleBottom + 8;
  scroller.scrollTop += delta;
}

function readTargetRect(target: string | null): TargetRect | null {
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
  const [viewportBox, setViewportBox] = useState(readVisualViewport);
  const [shortScreen, setShortScreen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuGuideLeft, setMenuGuideLeft] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);
  const keyboardOffset = viewportBox.bottomGap;

  useLayoutEffect(() => {
    if (!active || step === 'welcome' || formOpen) {
      setRect(null);
      return;
    }
    const update = () => {
      const open = menuIsOpen();
      setMenuOpen(open);
      setRect(readTargetRect(tourTargetForGuide(step, view, open)));
    };
    update();
    const el = document.querySelector(`[data-tour="${tourTargetForGuide(step, view, menuIsOpen())}"]`);
    if (el instanceof HTMLElement) {
      const rectNow = el.getBoundingClientRect();
      const reservedBottom = 180;
      const offscreen = rectNow.top < 72 || rectNow.bottom > window.innerHeight - reservedBottom;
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

  useLayoutEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (!active) {
      root.removeAttribute('data-onboarding-active');
      root.removeAttribute('data-onboarding-form');
      root.style.removeProperty('--tf-onboarding-bar-height');
      return;
    }
    root.setAttribute('data-onboarding-active', '1');

    const syncHeight = () => {
      const box = readVisualViewport();
      const height = barRef.current?.getBoundingClientRect().height ?? 0;
      let reserved = Math.ceil(height + box.bottomGap + 12);
      const modalOpen = formOpen || formOverlays().length > 0;
      root.style.setProperty('--tf-vv-height', `${box.height}px`);
      root.style.setProperty('--tf-vv-offset', `${box.offsetTop}px`);
      root.style.setProperty('--tf-onboarding-bar-height', `${reserved}px`);
      if (modalOpen) {
        root.setAttribute('data-onboarding-form', '1');
        fitFormOverlays(box.offsetTop, box.height, reserved);
        const barTop = barRef.current?.getBoundingClientRect().top ?? box.offsetTop + box.height;
        const overlap = actionButtonOverlap(barTop);
        if (overlap > 1) {
          reserved = Math.ceil(reserved + overlap);
          root.style.setProperty('--tf-onboarding-bar-height', `${reserved}px`);
          fitFormOverlays(box.offsetTop, box.height, reserved);
        }
      } else {
        root.removeAttribute('data-onboarding-form');
        clearFormOverlayStyles();
      }
      if (step === 'dashboard' && view === 'dashboard') {
        const barTop = box.offsetTop + box.height - height - 12;
        const summary = document.querySelector('[data-tour="dashboard-summary"]');
        const result = document.querySelector('[data-tour="dashboard-result"]');
        if (window.innerWidth < 768 && summary instanceof HTMLElement) {
          const summaryRect = summary.getBoundingClientRect();
          if (summaryRect.bottom > barTop) {
            const delta = summaryRect.bottom - barTop + 8;
            const maxDelta = Math.max(0, summaryRect.top - 72);
            if (maxDelta > 0) window.scrollBy(0, Math.min(delta, maxDelta));
          }
        } else if (window.innerWidth >= 768 && result instanceof HTMLElement) {
          const resultBottom = result.getBoundingClientRect().bottom;
          if (resultBottom > barTop) window.scrollBy(0, resultBottom - barTop + 8);
        }
      }
    };
    syncHeight();
    const later = window.setTimeout(syncHeight, 80);
    const laterAgain = window.setTimeout(syncHeight, 320);
    const watch = window.setInterval(syncHeight, 250);
    const observer = new MutationObserver(() => syncHeight());
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', syncHeight);
    window.visualViewport?.addEventListener('resize', syncHeight);
    window.visualViewport?.addEventListener('scroll', syncHeight);
    return () => {
      window.clearTimeout(later);
      window.clearTimeout(laterAgain);
      window.clearInterval(watch);
      observer.disconnect();
      window.removeEventListener('resize', syncHeight);
      window.visualViewport?.removeEventListener('resize', syncHeight);
      window.visualViewport?.removeEventListener('scroll', syncHeight);
      clearFormOverlayStyles();
      root.removeAttribute('data-onboarding-active');
      root.removeAttribute('data-onboarding-form');
      root.style.removeProperty('--tf-onboarding-bar-height');
      root.style.removeProperty('--tf-vv-height');
      root.style.removeProperty('--tf-vv-offset');
      root.removeAttribute('data-onboarding-menu-stack');
    };
  }, [active, formOpen, step, view, language, keyboardOffset, viewportBox.height, viewportBox.offsetTop]);

  useEffect(() => {
    if (!active) {
      setMenuOpen(false);
      return;
    }
    const syncMenu = () => setMenuOpen(menuIsOpen());
    syncMenu();
    const observer = new MutationObserver(syncMenu);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [active]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (!active || !menuOpen) {
      setMenuGuideLeft(0);
      root.removeAttribute('data-onboarding-menu-stack');
      return;
    }
    const placeGuide = () => {
      const panel = document.querySelector('[data-onboarding-menu-panel="true"]');
      if (!(panel instanceof HTMLElement)) return;
      const menuRight = panel.getBoundingClientRect().width;
      const width = window.innerWidth;
      const cardWidth = Math.min(768, Math.max(0, width - 16));
      const centeredLeft = (width - cardWidth) / 2;
      if (centeredLeft >= menuRight + 8) {
        setMenuGuideLeft(0);
        root.removeAttribute('data-onboarding-menu-stack');
        return;
      }
      if (width - menuRight >= 400) {
        setMenuGuideLeft(Math.round(menuRight));
        root.removeAttribute('data-onboarding-menu-stack');
        return;
      }
      setMenuGuideLeft(0);
      root.setAttribute('data-onboarding-menu-stack', '1');
    };
    placeGuide();
    const settled = window.setTimeout(placeGuide, 320);
    window.addEventListener('resize', placeGuide);
    return () => {
      window.clearTimeout(settled);
      window.removeEventListener('resize', placeGuide);
      root.removeAttribute('data-onboarding-menu-stack');
    };
  }, [active, menuOpen]);

  useEffect(() => {
    if (!active || !needsMenuGuide(step, view) || !menuOpen) return;
    const reveal = () => revealMenuTarget(menuTourTargetForStep(step));
    reveal();
    const soon = window.setTimeout(reveal, 80);
    const settled = window.setTimeout(reveal, 320);
    return () => {
      window.clearTimeout(soon);
      window.clearTimeout(settled);
    };
  }, [active, step, view, menuOpen]);

  useEffect(() => {
    if (!active) return;
    const syncShortScreen = () => setShortScreen(window.innerHeight < 760 && window.innerWidth < 768);
    syncShortScreen();
    window.addEventListener('resize', syncShortScreen);
    return () => window.removeEventListener('resize', syncShortScreen);
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, onSkip]);

  useEffect(() => {
    if (!active || typeof window === 'undefined') return;
    const syncViewport = () => setViewportBox(readVisualViewport());
    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.visualViewport?.addEventListener('resize', syncViewport);
    window.visualViewport?.addEventListener('scroll', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.visualViewport?.removeEventListener('resize', syncViewport);
      window.visualViewport?.removeEventListener('scroll', syncViewport);
    };
  }, [active]);

  if (!active || typeof document === 'undefined') return null;

  const expectedView = viewForOnboardingStep(step);
  const menuLesson = needsMenuGuide(step, view);
  const onExpectedView = step === 'welcome' || menuLesson || view === expectedView;
  const stepIndex =
    step === 'account' ? 1 : step === 'funds' ? 2 : step === 'transaction' ? 3 : step === 'dashboard' ? 4 : 0;
  const nav = t(language).nav;
  const menuPage =
    step === 'account' ? nav.accounts : step === 'funds' ? nav.funds : step === 'transaction' ? nav.history : nav.dashboard;
  const menuBody = (menuOpen ? copy.accountMenuPickBody : copy.accountMenuBody).replace('{page}', menuPage);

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
      : menuLesson
        ? menuBody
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
          top: Math.max(4, rect.top - PAD),
          left: Math.max(4, rect.left - PAD),
          width: rect.width + PAD * 2,
          height: rect.height + PAD * 2,
        }
      : null;

  const card = (
    <div className="mx-auto w-full max-w-3xl rounded-xl border border-indigo-200 bg-white px-3 py-2 shadow-lg dark:border-slate-600 dark:bg-slate-800">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          {step !== 'welcome' && (
            <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-300">
              {copy.stepLabel.replace('{current}', String(stepIndex)).replace('{total}', '4')}
            </p>
          )}
          <h2 id="onboarding-title" className="text-sm font-bold text-slate-800 dark:text-slate-100 sm:text-base">
            {title}
          </h2>
          {!(formOpen && shortScreen) && (
            <p className="mt-1 text-xs leading-snug text-slate-600 dark:text-slate-300 sm:text-sm sm:leading-relaxed">{body}</p>
          )}
          {!onExpectedView && (
            <button
              type="button"
              onClick={onGoToStep}
              className="mt-2 text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
            >
              {copy.goToStep}
            </button>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onSkip}
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 min-h-11"
          >
            {step === 'welcome' ? copy.later : copy.skip}
          </button>
          {step === 'welcome' && (
            <button
              type="button"
              onClick={onStart}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700 min-h-11"
            >
              {copy.start}
            </button>
          )}
          {step === 'dashboard' && view === 'dashboard' && (
            <button
              type="button"
              onClick={onFinish}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700 min-h-11"
            >
              {copy.finish}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(
    <div
      className="pointer-events-none fixed inset-0 z-[10040]"
      style={{ pointerEvents: 'none', zIndex: menuOpen ? 1000000 : 10040 }}
      data-onboarding-tour="true"
    >
      {hole && (
        <div
          className="pointer-events-none absolute rounded-xl"
          style={{
            top: hole.top,
            left: hole.left,
            width: hole.width,
            height: hole.height,
            boxShadow: '0 0 0 2px #818cf8',
          }}
        />
      )}

      <div
        ref={barRef}
        className="pointer-events-auto absolute right-0 px-2 pt-1 sm:px-3 sm:pt-2"
        style={{
          pointerEvents: 'auto',
          left: menuOpen ? menuGuideLeft : 0,
          bottom: viewportBox.bottomGap,
          paddingBottom: keyboardOffset > 0 ? 8 : 'max(8px, env(safe-area-inset-bottom, 0px))',
        }}
        role="dialog"
        aria-modal="false"
        aria-labelledby="onboarding-title"
      >
        {card}
      </div>
    </div>,
    document.body
  );
};

export default OnboardingTour;
