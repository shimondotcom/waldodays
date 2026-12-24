import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { t } from '@/lib/i18n';

// A step-by-step tour that dims the page and cuts a hole around one element
// at a time, with a short card next to it.
//
// steps: [{ target?, title, body, action?: { label, run } }]
//  - target: a CSS selector (e.g. '[data-tour="people"]'). The first visible
//    match is used, so one selector can name both the desktop and the phone
//    copy of a control. No target, or none visible: the card sits centred.
//  - action: an extra primary button on that step (e.g. "Connect calendar").
//    `run` may return a promise; the tour stays open while it runs.
// onClose(reason): 'done' | 'skip' | 'action'.
const PAD = 8;
const GAP = 12;
const CARD_W = 340;

function findVisible(selector) {
  if (!selector) return null;
  for (const el of document.querySelectorAll(selector)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

export default function SpotlightTour({ steps: allSteps, onClose }) {
  // Steps whose element isn't on the page (e.g. no calendar step, or the
  // Get started card is gone after a first update)
  // are left out, so the counter only counts what's shown.
  const steps = useMemo(
    () => allSteps.filter((s) => !s.target || findVisible(s.target)),
    // Decided once when the tour opens.
    [],
  );
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const step = steps[index];
  const isLast = index === steps.length - 1;

  const measure = useCallback(() => {
    const el = findVisible(step?.target);
    setRect(el ? el.getBoundingClientRect() : null);
  }, [step]);

  // Bring the element into view, then measure once scrolling settles.
  useLayoutEffect(() => {
    setError('');
    const el = findVisible(step?.target);
    if (el) {
      const r = el.getBoundingClientRect();
      const fits = r.top >= 80 && r.bottom <= window.innerHeight - 100;
      if (!fits) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    measure();
    const t = setTimeout(measure, 350);
    return () => clearTimeout(t);
  }, [step, measure]);

  useEffect(() => {
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [measure]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose('skip');
      if (e.key === 'ArrowRight' && !isLast) setIndex((i) => i + 1);
      if (e.key === 'ArrowLeft' && index > 0) setIndex((i) => i - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, isLast, onClose]);

  if (!step) return null;

  const runAction = async () => {
    setBusy(true);
    setError('');
    try {
      await step.action.run();
      onClose('action');
    } catch (err) {
      setError(err?.message || t('Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  // Card position: below the element if there's room, else above; centred
  // when there's no element.
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cardW = Math.min(CARD_W, vw - 24);
  let cardStyle;
  if (rect) {
    const left = Math.max(12, Math.min(rect.left + rect.width / 2 - cardW / 2, vw - cardW - 12));
    const below = vh - rect.bottom;
    cardStyle = below > 240 || below > rect.top
      ? { top: rect.bottom + PAD + GAP, left, width: cardW }
      : { bottom: vh - rect.top + PAD + GAP, left, width: cardW };
  } else {
    cardStyle = { top: '50%', left: '50%', width: cardW, transform: 'translate(-50%, -50%)' };
  }

  return createPortal(
    <div className="fixed inset-0 z-[10000]" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {/* Clicks outside the card do nothing (no accidental dismiss). */}
      <div className="absolute inset-0" />
      {rect ? (
        <div
          className="absolute rounded-2xl ring-2 ring-brand transition-all duration-300 ease-out pointer-events-none"
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: '0 0 0 9999px rgba(20, 16, 14, 0.6)',
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-[rgba(20,16,14,0.6)]" />
      )}

      <div
        className="absolute rounded-2xl bg-surface shadow-2xl p-5 transition-all duration-300 ease-out"
        style={cardStyle}
      >
        <button
          type="button"
          onClick={() => onClose('skip')}
          aria-label={t('Close tour')}
          className="absolute top-3 end-3 text-gray-400 hover:text-gray-600"
        >
          <X className="w-4 h-4" />
        </button>

        <p className="text-[11px] font-semibold uppercase tracking-wider text-brand">
          {steps.length > 1 ? t('{n} of {total}', { n: index + 1, total: steps.length }) : t('Tip')}
        </p>
        <h2 id="tour-title" className="mt-1 pe-6 font-display text-xl text-ink">{step.title}</h2>
        <p className="mt-1.5 text-sm text-gray-600 leading-relaxed">{step.body}</p>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

        <div className="mt-4 flex items-center gap-2">
          {index > 0 ? (
            <button
              type="button"
              onClick={() => setIndex((i) => i - 1)}
              className="flex items-center text-sm text-gray-500 hover:text-ink me-auto"
            >
              <ChevronLeft className="w-4 h-4" />{t('Back')}
            </button>
          ) : (
            <button type="button" onClick={() => onClose('skip')} className="text-sm text-gray-500 hover:text-ink me-auto">
              {t('Skip tour')}
            </button>
          )}

          {step.action ? (
            <>
              <Button type="button" variant="ghost" size="sm" className="rounded-full" onClick={() => (isLast ? onClose('done') : setIndex((i) => i + 1))}>
                {isLast ? t('Later') : t('Not now')}
              </Button>
              <Button type="button" size="sm" disabled={busy} onClick={runAction} className="rounded-full bg-brand hover:bg-brand-dark">
                {busy && <Loader2 className="w-4 h-4 me-1.5 animate-spin" />}
                {step.action.label}
              </Button>
            </>
          ) : (
            <Button type="button" size="sm" onClick={() => (isLast ? onClose('done') : setIndex((i) => i + 1))} className="rounded-full bg-brand hover:bg-brand-dark">
              {isLast ? t('Got it') : index === 0 ? t('Show me') : t('Next')}
            </Button>
          )}
        </div>

        {steps.length > 1 && (
          <div className="mt-4 flex justify-center gap-1.5">
            {steps.map((_, i) => (
              <span
                key={i}
                className={cn('h-1.5 rounded-full transition-all', i === index ? 'w-4 bg-brand' : 'w-1.5 bg-gray-200')}
              />
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
