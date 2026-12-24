import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { t } from '@/lib/i18n';

// Photos on an Updates card, laid out so every photo (or a "+N" count) is
// visible at once: no sideways scrolling, which was easy to miss on desktop.
//   1: full width · 2: side by side · 3: one large, two stacked · 4+: 2×2
// Tapping a photo opens a viewer with arrows, arrow keys and swipe.
export default function PhotoGrid({ images, alt = '' }) {
  const [open, setOpen] = useState(null); // index, or null
  if (!images?.length) return null;

  const shown = images.slice(0, 4);
  const extra = images.length - shown.length;
  const tile = (src, i, className) => (
    <button
      key={src + i}
      type="button"
      onClick={() => setOpen(i)}
      className={cn('relative block overflow-hidden bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand', className)}
      aria-label={t('Open photo {value} of {images}', { value: i + 1, images: images.length })}
    >
      <img src={src} alt={alt} loading="lazy" className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.02]" />
      {i === shown.length - 1 && extra > 0 && (
        <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white text-2xl font-semibold">+{extra}</span>
      )}
    </button>
  );

  let grid;
  if (images.length === 1) {
    grid = tile(images[0], 0, 'w-full max-h-[32rem] [&_img]:max-h-[32rem]');
  } else if (images.length === 2) {
    grid = <div className="grid grid-cols-2 gap-0.5 aspect-[2/1]">{shown.map((s, i) => tile(s, i, 'h-full'))}</div>;
  } else if (images.length === 3) {
    grid = (
      <div className="grid grid-cols-2 grid-rows-2 gap-0.5 aspect-[4/3]">
        {tile(shown[0], 0, 'row-span-2 h-full')}
        {tile(shown[1], 1, 'h-full')}
        {tile(shown[2], 2, 'h-full')}
      </div>
    );
  } else {
    grid = <div className="grid grid-cols-2 grid-rows-2 gap-0.5 aspect-square sm:aspect-[4/3]">{shown.map((s, i) => tile(s, i, 'h-full'))}</div>;
  }

  return (
    <>
      <div className="mt-3">{grid}</div>
      <PhotoViewer images={images} index={open} onIndexChange={setOpen} />
    </>
  );
}

function PhotoViewer({ images, index, onIndexChange }) {
  const touchX = useRef(null);
  const isOpen = index !== null;
  const count = images.length;
  const go = (step) => onIndexChange((i) => (i + step + count) % count);

  useEffect(() => {
    if (!isOpen || count < 2) return undefined;
    const onKey = (e) => {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && onIndexChange(null)}>
      <DialogContent
        className="max-w-none w-screen h-[100dvh] max-h-none p-0 rounded-none border-0 bg-black flex items-center justify-center [&>button:last-child]:hidden"
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touchX.current === null || count < 2) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          touchX.current = null;
        }}
      >
        <DialogTitle className="sr-only">{t('Photo {value} of {count}', { value: (index ?? 0) + 1, count })}</DialogTitle>
        {isOpen && <img src={images[index]} alt="" className="w-full h-full object-contain select-none" />}
        <button
          type="button"
          onClick={() => onIndexChange(null)}
          className="absolute end-4 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20"
          style={{ top: 'calc(env(safe-area-inset-top) + 1rem)' }}
          aria-label={t('Close')}
        >
          <X className="w-5 h-5" />
        </button>
        {count > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label={t('Previous photo')}
              className="absolute start-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20">
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button type="button" onClick={() => go(1)} aria-label={t('Next photo')}
              className="absolute end-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20">
              <ChevronRight className="w-6 h-6" />
            </button>
            <p className="absolute left-1/2 -translate-x-1/2 text-sm text-white/80 tabular-nums" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 1.25rem)' }}>
              {index + 1} / {count}
            </p>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
