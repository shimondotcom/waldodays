import React, { useState, useEffect } from 'react';
import { Copy, CheckCircle, Share2, Loader2, Code2, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { waldo } from '@/api/waldoClient';
import { Link } from 'react-router-dom';
import { canUse } from '@/lib/billing';
import WorkChatCard from './WorkChatCard';
import TwitterConnectSection from './TwitterConnectSection';
import GitHubLocationCard from './GitHubLocationCard';

function generateProfileId() {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let id = '';
    for (let i = 0; i < 10; i++) {
        id += chars[Math.floor(Math.random() * chars.length)];
    }
    return id;
}

export default function ShareProfileSection({ user }) {
    const [copied, setCopied] = useState(false);
    const [profileId, setProfileId] = useState(user.profile_id || null);
    const [generating, setGenerating] = useState(false);

    useEffect(() => {
        if (!profileId) {
            generateAndSave();
        }
    }, []);

    const generateAndSave = async () => {
        setGenerating(true);
        const newId = generateProfileId();
        await waldo.auth.updateMe({ profile_id: newId });
        setProfileId(newId);
        setGenerating(false);
    };

    const profileSlug = user.username || profileId;
    const profileUrl = profileSlug ? `${window.location.origin}/u/${profileSlug}` : '';

    const handleCopy = () => {
        if (!profileUrl) return;
        navigator.clipboard.writeText(profileUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="max-w-lg mx-auto py-8 space-y-8">
            <div className="bg-surface rounded-xl border border-gray-200 p-6">
                <div className="flex items-center gap-2 mb-2">
                    <Share2 className="w-5 h-5 text-brand" />
                    <h2 className="font-semibold text-gray-900">Your public profile link</h2>
                </div>
                <p className="text-sm text-gray-400 mb-5">
                    It shows only where you are now, never your trips. Anyone with the link can ask for an email when you arrive somewhere new, and you approve each one.
                </p>
                {generating ? (
                    <div className="flex items-center gap-2 text-gray-400 text-sm">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Generating your link...
                    </div>
                ) : (
                    <div className="flex gap-2">
                        <Input value={profileUrl} readOnly className="flex-1 text-sm text-gray-600 bg-gray-50" />
                        <Button
                            onClick={handleCopy}
                            variant="outline"
                            className="shrink-0 gap-1.5"
                        >
                            {copied ? (
                                <><CheckCircle className="w-4 h-4 text-green-500" /> Copied</>
                            ) : (
                                <><Copy className="w-4 h-4" /> Copy</>
                            )}
                        </Button>
                    </div>
                )}
            </div>

            {profileId && <EmailSignature profileId={profileId} profileSlug={profileSlug} name={(user.display_name || user.full_name || '').split(' ')[0]} />}

            <WorkChatCard />

            <TwitterConnectSection user={user} />

            <GitHubLocationCard />

            {/* API / Embed section */}
            {profileId && (
                <div className="bg-surface rounded-xl border border-gray-200 p-6">
                    <div className="flex items-center gap-2 mb-2">
                        <Code2 className="w-5 h-5 text-brand" />
                        <h2 className="font-semibold text-gray-900">Embed your location on another website</h2>
                    </div>
                    <p className="text-sm text-gray-400 mb-4">
                        Paste this snippet into any webpage to show your current location as a clickable link — it updates automatically as you travel.
                    </p>
                    {canUse(user, 'embed') ? (
                        <EmbedSnippet profileId={profileId} />
                    ) : (
                        <p className="text-sm text-gray-600">
                            Embedding is part of Waldo Plus.{' '}
                            <Link to="/pricing" className="font-medium text-brand hover:underline">See Waldo Plus</Link>
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

function EmbedSnippet({ profileId }) {
    const [copied, setCopied] = useState(false);
    const [locationData, setLocationData] = useState(null);
    const [loadingPreview, setLoadingPreview] = useState(true);
    const apiUrl = `https://waldodays.com/functions/getCurrentLocation`;
    const profileUrl = `${window.location.origin}/u/${profileId}`; // embed always uses stable profile_id

    useEffect(() => {
        waldo.functions.invoke('getCurrentLocation', { profile_id: profileId })
            .then(res => setLocationData(res.data))
            .finally(() => setLoadingPreview(false));
    }, [profileId]);

    const snippet = `<a id="waldo-location" href="${profileUrl}" target="_blank">📍 Loading...</a>

<script>
  fetch('${apiUrl}', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profile_id: '${profileId}' })
  })
  .then(r => r.json())
  .then(data => {
    const link = document.getElementById('waldo-location');
    if (data.city) {
      link.textContent = '📍 ' + data.city + ', ' + data.country;
      link.href = data.profile_url;
    }
  });
<\/script>`;

    const handleCopy = () => {
        navigator.clipboard.writeText(snippet);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="space-y-4">
            {/* Live Preview */}
            <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Preview</p>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 flex items-center gap-2">
                    <span className="text-sm text-gray-400 mr-1">Your website text...</span>
                    {loadingPreview ? (
                        <span className="text-sm text-gray-400 italic">loading location...</span>
                    ) : locationData?.city ? (
                        <a
                            href={profileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-brand underline underline-offset-2 font-medium hover:text-red-700"
                        >
                            📍 {locationData.city}, {locationData.country}
                        </a>
                    ) : (
                        <span className="text-sm text-gray-400 italic">No current location found</span>
                    )}
                    <span className="text-sm text-gray-400 ml-1">...more text</span>
                </div>
                <p className="text-xs text-gray-400 mt-1.5">This is exactly how it will appear — click it to open your profile.</p>
            </div>

            {/* Code snippet */}
            <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Embed code</p>
                <pre className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-xs text-gray-700 overflow-x-auto whitespace-pre-wrap break-all leading-relaxed mb-3">
                    {snippet}
                </pre>
                <Button onClick={handleCopy} variant="outline" size="sm" className="gap-1.5">
                    {copied ? (
                        <><CheckCircle className="w-4 h-4 text-green-500" /> Copied!</>
                    ) : (
                        <><Copy className="w-4 h-4" /> Copy snippet</>
                    )}
                </Button>
            </div>
        </div>
    );
}

// A live image for an email signature, like "Sent from my iPhone": it's drawn
// by /sig/<profile_id>.png each time the mail is opened, so it always shows
// where you are now (city only; trips stay private). See api/signature.js.
function EmailSignature({ profileId, profileSlug, name }) {
    const [copied, setCopied] = useState(null);
    const imgUrl = `https://waldodays.com/sig/${profileId}.png`;
    const linkUrl = `https://waldodays.com/u/${profileSlug}`;
    const html = `<a href="${linkUrl}" style="text-decoration:none"><img src="${imgUrl}" width="320" height="22" alt="📍 Where I am now" style="display:block;border:0;width:320px;height:22px"></a>`;

    const flash = (which) => {
        setCopied(which);
        setTimeout(() => setCopied(null), 2000);
    };

    // Copies it as formatted content, ready to paste into a mail app's
    // signature box; falls back to the HTML code where that isn't supported.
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
        flash('sig');
    };

    const copyHtml = async () => {
        await navigator.clipboard.writeText(html);
        flash('html');
    };

    return (
        <div className="bg-surface rounded-xl border border-gray-200 p-6">
            <div className="flex items-center gap-2 mb-2">
                <Mail className="w-5 h-5 text-brand" />
                <h2 className="font-semibold text-gray-900">Email signature</h2>
            </div>
            <p className="text-sm text-gray-400 mb-4">
                A line under your emails that shows where you are, like &ldquo;Sent from my iPhone&rdquo;. It updates by itself when you log a new trip and shows only the city you&rsquo;re in, never your trips. It doesn&rsquo;t track who opens your mail.
            </p>

            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Preview</p>
            <div className="bg-white border border-gray-200 rounded-lg p-4 mb-4 text-sm text-gray-700">
                <p className="mb-3">Best,<br />{name || 'Me'}</p>
                <a href={linkUrl} target="_blank" rel="noopener noreferrer">
                    <img src={imgUrl} width={320} height={22} alt="Where I am now" className="block" />
                </a>
            </div>

            <div className="flex flex-wrap gap-2 mb-4">
                <Button onClick={copySignature} size="sm" className="gap-1.5">
                    {copied === 'sig' ? <><CheckCircle className="w-4 h-4" /> Copied</> : <><Copy className="w-4 h-4" /> Copy signature</>}
                </Button>
                <Button onClick={copyHtml} variant="outline" size="sm" className="gap-1.5">
                    {copied === 'html' ? <><CheckCircle className="w-4 h-4 text-green-500" /> Copied</> : <><Code2 className="w-4 h-4" /> Copy HTML</>}
                </Button>
            </div>

            <ul className="text-xs text-gray-500 space-y-1 list-disc pl-4">
                <li><span className="font-medium text-gray-600">Gmail:</span> Settings → See all settings → Signature, paste, then Save Changes.</li>
                <li><span className="font-medium text-gray-600">Apple Mail on Mac:</span> Settings → Signatures, paste, and untick &ldquo;Always match my default message font&rdquo;.</li>
                <li>The image is fetched when someone opens your email, so an old email shows where you are now, not where you were when you sent it.</li>
            </ul>
        </div>
    );
}
