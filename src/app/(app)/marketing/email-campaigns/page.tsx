'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { asNum, asText, useShowcaseCampaign } from '@/app/(app)/marketing/_components/use-showcase-campaign';

type EmailAsset = {
  id: number;
  template_name: string;
  subject: string;
  body: string;
  status: string;
  scheduled_date: string | null;
  open_rate: number;
  click_rate: number;
};

function shortDate(value: string | null): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString();
}

export default function EmailCampaignsPage() {
  const { details, showcaseCampaign, loading, error } = useShowcaseCampaign();
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [localError, setLocalError] = useState('');

  const emails = useMemo(() => {
    const rows = (details?.email_templates ?? []) as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: asNum(row.id),
      template_name: asText(row.template_name),
      subject: asText(row.subject),
      body: asText(row.body),
      status: asText(row.status) || 'Draft',
      scheduled_date: asText(row.scheduled_date) || null,
      open_rate: asNum(row.open_rate),
      click_rate: asNum(row.click_rate),
    })) as EmailAsset[];
  }, [details?.email_templates]);

  const avgOpenRate = emails.length ? emails.reduce((acc, e) => acc + e.open_rate, 0) / emails.length : 0;
  const avgClickRate = emails.length ? emails.reduce((acc, e) => acc + e.click_rate, 0) / emails.length : 0;

  async function markSent(asset: EmailAsset) {
    if (!showcaseCampaign) return;
    setLocalError('');
    setUpdatingId(asset.id);
    try {
      const res = await fetch('/api/marketing/campaign-assets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignId: showcaseCampaign.id,
          assetType: 'email',
          assetId: asset.id,
          template_name: asset.template_name,
          subject: asset.subject,
          body: asset.body,
          status: 'Sent',
          sent_date: new Date().toISOString(),
          open_rate: asset.open_rate,
          click_rate: asset.click_rate,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error ?? 'Failed to update email status');
      }

      window.location.reload();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to update email status');
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Email Campaigns</h1>
        <p className="text-sm text-slate-400 mt-1">
          {showcaseCampaign ? `Live templates for ${showcaseCampaign.campaign_name}` : 'No campaign selected'}
        </p>
      </div>

      {(error || localError) && (
        <div className="rounded-lg border border-rose-700 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
          {error || localError}
        </div>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Templates</div>
          <div className="text-2xl font-semibold text-slate-100 mt-1">{loading ? '...' : emails.length}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Avg Open Rate</div>
          <div className="text-2xl font-semibold text-blue-300 mt-1">{loading ? '...' : `${avgOpenRate.toFixed(1)}%`}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Avg Click Rate</div>
          <div className="text-2xl font-semibold text-cyan-300 mt-1">{loading ? '...' : `${avgClickRate.toFixed(1)}%`}</div>
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-200">Template Queue</h2>
          <Link href="/marketing/campaigns" className="text-xs text-blue-300 hover:text-blue-200">
            Create/edit templates in Campaigns
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-800">
                <th className="py-2 pr-3">Template</th>
                <th className="py-2 pr-3">Subject</th>
                <th className="py-2 pr-3">Scheduled</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {!loading && emails.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">No email templates yet.</td>
                </tr>
              )}
              {emails.map((email) => {
                const isSent = email.status.toLowerCase() === 'sent';
                return (
                  <tr key={email.id} className="border-b border-slate-800/60 text-slate-300">
                    <td className="py-2 pr-3">{email.template_name || '-'}</td>
                    <td className="py-2 pr-3">{email.subject || '-'}</td>
                    <td className="py-2 pr-3">{shortDate(email.scheduled_date)}</td>
                    <td className="py-2 pr-3">{email.status}</td>
                    <td className="py-2 pr-3 text-right">
                      <button
                        onClick={() => markSent(email)}
                        disabled={isSent || updatingId === email.id}
                        className="px-3 py-1.5 rounded-md text-xs bg-blue-700 hover:bg-blue-600 disabled:bg-slate-700 text-white"
                      >
                        {updatingId === email.id ? 'Updating...' : isSent ? 'Sent' : 'Mark Sent'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
