import { useState } from 'react';
import { Mail } from 'lucide-react';
import { CARD, CardHeading, CopyButton, OpenArrow } from './parts';
import { t } from '@/lib/i18n';
import { tx } from '@/lib/i18nRich';

// A live image for an email signature, like "Sent from my iPhone": it's drawn
// by /sig/<profile_id>.png each time the mail is opened, so it always shows
// where you are now (city only; trips stay private). See api/signature.js.
export default function SignatureCard({ profileId, slug, name }) {
  const [open, setOpen] = useState(false);
  const imgUrl = `https://waldodays.com/sig/${profileId}.png`;
  const linkUrl = `https://waldodays.com/u/${slug}`;
  const html = `<a href="${linkUrl}" style="text-decoration:none"><img src="${imgUrl}" width="320" height="22" alt="📍 Where I am now" style="display:block;border:0;width:320px;height:22px"></a>`;

  // Copies it as formatted content, ready to paste into a mail app's
  // signature box; falls back to the HTML code where that isn't supported.
  // Then shows where to paste it.
  const copySignature = async () => {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([linkUrl], { type: 'text/plain' }),
        }),
      ]);
    } catch {
      await navigator.clipboard.writeText(html);
    }
    setOpen(true);
  };

  return (
    <section className={`${CARD} p-5 sm:p-6`}>
      <CardHeading icon={Mail} title={t('Email signature')}>
        {t('A line under your emails with the city you’re in, like “Sent from my iPhone”. It updates by itself, never shows your trips, and doesn’t track who opens your mail.')}
      </CardHeading>

      {/* White in dark mode too, as in most mail apps: the image has grey text. */}
      <div className="mt-4 rounded-xl border border-gray-200 bg-white p-4 text-sm text-[#44403c]">
        <p className="mb-3">{tx('Best,<0/>{name}', { name: name || t('Me') }, [<br />])}</p>
        <a href={linkUrl} target="_blank" rel="noopener noreferrer">
          <img src={imgUrl} width={320} height={22} alt={t('Where I am now')} className="block" />
        </a>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <CopyButton onCopy={copySignature} label={t('Copy signature')} />
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex items-center gap-1 py-2 text-sm font-medium text-gray-600 hover:text-ink"
        >
          {t('How to add it')}{' '}<OpenArrow open={open} />
        </button>
      </div>

      {open && (
        <div className="mt-3 space-y-2 text-sm text-gray-500">
          <p>{tx('<0>Gmail:</0> Settings → See all settings → Signature, paste, then Save Changes.', null, [<span className="font-medium text-ink" />])}</p>
          <p>{tx('<0>Apple Mail on Mac:</0> Settings → Signatures, paste, and untick “Always match my default message font”.', null, [<span className="font-medium text-ink" />])}</p>
          <p>{t('An old email shows where you are now, not where you were when you sent it.')}</p>
          <CopyButton variant="outline" size="sm" label={t('Copy as HTML')} onCopy={() => navigator.clipboard.writeText(html)} />
        </div>
      )}
    </section>
  );
}
