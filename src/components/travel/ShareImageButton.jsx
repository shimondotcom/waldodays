import { useEffect, useRef, useState } from 'react';
import { CheckCircle, Copy, Share } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { travelImage } from './shareImage';
import { t } from '@/lib/i18n';

const FILE = { countries: 'countries.png', states: 'us-states.png' };

// Phones and tablets get the share menu, where a picture goes straight to an
// app. With a mouse, copying and pasting into a post is quicker.
function usesShareMenu() {
  if (!window.matchMedia?.('(pointer: coarse)').matches || !navigator.canShare) return false;
  return navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] });
}

const canCopy = () => typeof window.ClipboardItem === 'function' && !!navigator.clipboard?.write;

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Copies the map and badges as a picture (or shares it, or saves it if neither works). */
export default function ShareImageButton({ kind, codes }) {
  const [share] = useState(usesShareMenu);
  const [done, setDone] = useState(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);

  const say = (text) => {
    setDone(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(null), 2500);
  };

  const run = async () => {
    setBusy(true);
    const image = travelImage(kind, codes);
    try {
      if (share) {
        await navigator.share({ files: [new File([await image], FILE[kind], { type: 'image/png' })] });
        return;
      }
      if (canCopy()) {
        try {
          // Safari only allows this straight from the click, so it gets the
          // picture as a promise rather than after waiting for it.
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': image })]);
          say(t('Copied'));
          return;
        } catch (e) {
          console.warn('Copying the image was refused, saving it instead', e);
        }
      }
      download(await image, FILE[kind]);
      say(t('Saved'));
    } catch (e) {
      if (e?.name === 'AbortError') return; // closed the share menu
      console.error('Sharing the image failed', e);
      say(t('Didn’t work, try again'));
    } finally {
      setBusy(false);
    }
  };

  const Icon = share ? Share : Copy;
  return (
    <Button variant="outline" size="sm" onClick={run} disabled={busy} className="shrink-0 gap-1.5">
      <span aria-live="polite" className="contents">
        {done ? <>{(done === t('Copied') || done === t('Saved')) && <CheckCircle className="w-4 h-4" />} {done}</> : <><Icon className="w-4 h-4" /> {share ? t('Share image') : t('Copy image')}</>}
      </span>
    </Button>
  );
}
