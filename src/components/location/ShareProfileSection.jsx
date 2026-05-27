import React, { useState } from 'react';
import { Copy, CheckCircle, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function ShareProfileSection({ user }) {
    const [copied, setCopied] = useState(false);

    const profileUrl = `${window.location.origin}/u/${encodeURIComponent(user.email)}`;

    const handleCopy = () => {
        navigator.clipboard.writeText(profileUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="max-w-lg mx-auto py-8">
            <div className="bg-white rounded-xl border border-gray-200 p-6">
                <div className="flex items-center gap-2 mb-2">
                    <Share2 className="w-5 h-5 text-[#E53935]" />
                    <h2 className="font-semibold text-gray-900">Your public profile link</h2>
                </div>
                <p className="text-sm text-gray-400 mb-5">
                    Share this link with anyone — they can see your travel timeline and subscribe to your updates without needing a Waldo account.
                </p>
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
            </div>
        </div>
    );
}