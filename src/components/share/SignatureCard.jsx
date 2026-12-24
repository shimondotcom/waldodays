import { useState } from 'react';
import { Mail } from 'lucide-react';
import { CARD, CardHeading, CopyButton, OpenArrow } from './parts';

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
      <CardHeading icon={Mail} title="Email signature">
        A line under your emails with the city you&rsquo;re in, like &ldquo;Sent from my iPhone&rdquo;. It updates by
        itself, never shows your trips, and doesn&rsquo;t track who opens your mail.
      </CardHeading>

      {/* White in dark mode too, as in most mail apps: the image has grey text. */}
      <div className="mt-4 rounded-xl border border-gray-200 bg-white p-4 text-sm text-[#44403c]">
        <p className="mb-3">Best,<br />{name || 'Me'}</p>
        <a href={linkUrl} target="_blank" rel="noopener noreferrer">
          <img src={imgUrl} width={320} height={22} alt="Where I am now" className="block" />
        </a>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <CopyButton onCopy={copySignature} label="Copy signature" />
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex items-center gap-1 py-2 text-sm font-medium text-gray-600 hover:text-ink"
        >
          How to add it <OpenArrow open={open} />
        </button>
      </div>

      {open && (
        <div className="mt-3 space-y-2 text-sm text-gray-500">
          <p><span className="font-medium text-ink">Gmail:</span> Settings → See all settings → Signature, paste, then Save Changes.</p>
          <p><span className="font-medium text-ink">Apple Mail on Mac:</span> Settings → Signatures, paste, and untick &ldquo;Always match my default message font&rdquo;.</p>
          <p>An old email shows where you are now, not where you were when you sent it.</p>
          <CopyButton variant="outline" size="sm" label="Copy as HTML" onCopy={() => navigator.clipboard.writeText(html)} />
        </div>
      )}
    </section>
  );
}
