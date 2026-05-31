import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CreditCard, FileText, ExternalLink, Loader2, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';

const statusColors = {
  active: 'bg-green-100 text-green-700',
  trialing: 'bg-blue-100 text-blue-700',
  past_due: 'bg-orange-100 text-orange-700',
  canceled: 'bg-gray-100 text-gray-600',
  unpaid: 'bg-red-100 text-red-700',
  none: 'bg-gray-100 text-gray-500',
};

const statusLabels = {
  active: 'Active',
  trialing: 'Free Trial',
  past_due: 'Past Due',
  canceled: 'Canceled',
  unpaid: 'Unpaid',
  none: 'No Subscription',
};

export default function BillingSettings() {
  const [billing, setBilling] = useState(null);
  const [loading, setLoading] = useState(true);
  const [portalLoading, setPortalLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await base44.functions.invoke('getSubscriptionStatus', {});
        setBilling(res.data);
      } catch (e) {
        setError('Could not load billing information.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const openPortal = async () => {
    // Block if in iframe
    if (window.self !== window.top) {
      alert('Billing portal only works from the published app.');
      return;
    }
    setPortalLoading(true);
    try {
      const res = await base44.functions.invoke('getStripePortal', {});
      if (res.data?.url) {
        window.location.href = res.data.url;
      } else {
        setError(res.data?.error || 'Could not open billing portal.');
      }
    } catch (e) {
      setError('Failed to open billing portal.');
    } finally {
      setPortalLoading(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="pt-6 flex items-center gap-3 text-gray-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">Loading billing info...</span>
        </CardContent>
      </Card>
    );
  }

  const status = billing?.status || 'none';
  const hasSubscription = status !== 'none';

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="w-5 h-5" />
          Billing & Subscription
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Status row */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-700">Subscription Status</p>
            {status === 'trialing' && billing?.trial_end && (
              <p className="text-xs text-gray-400 mt-0.5">
                Trial ends {format(new Date(billing.trial_end * 1000), 'MMM d, yyyy')}
              </p>
            )}
            {status === 'active' && billing?.current_period_end && (
              <p className="text-xs text-gray-400 mt-0.5">
                {billing.cancel_at_period_end
                  ? `Cancels on ${format(new Date(billing.current_period_end * 1000), 'MMM d, yyyy')}`
                  : `Renews ${format(new Date(billing.current_period_end * 1000), 'MMM d, yyyy')}`}
              </p>
            )}
          </div>
          <span className={`text-xs font-semibold px-3 py-1 rounded-full ${statusColors[status]}`}>
            {statusLabels[status]}
          </span>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        {/* Manage button */}
        {hasSubscription ? (
          <Button
            onClick={openPortal}
            disabled={portalLoading}
            variant="outline"
            className="w-full"
          >
            {portalLoading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <ExternalLink className="w-4 h-4 mr-2" />
            )}
            Manage Payment & Invoices
          </Button>
        ) : (
          <Button
            onClick={() => window.location.href = '/Pricing'}
            className="w-full bg-[#E53935] hover:bg-[#D32F2F]"
          >
            Start 14-Day Free Trial
          </Button>
        )}

        {/* Recent invoices */}
        {billing?.invoices?.length > 0 && (
          <div>
            <p className="text-sm font-medium text-gray-700 mb-3 flex items-center gap-1.5">
              <FileText className="w-4 h-4" /> Recent Invoices
            </p>
            <div className="space-y-2">
              {billing.invoices.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">
                    {format(new Date(inv.date * 1000), 'MMM d, yyyy')}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="font-medium text-gray-800">
                      ${(inv.amount / 100).toFixed(2)} {inv.currency.toUpperCase()}
                    </span>
                    {inv.pdf && (
                      <a
                        href={inv.pdf}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#E53935] hover:underline text-xs flex items-center gap-1"
                      >
                        PDF <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}