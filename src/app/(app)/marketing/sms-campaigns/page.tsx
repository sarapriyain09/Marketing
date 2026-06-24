'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { asNum, asText, useShowcaseCampaign } from '@/app/(app)/marketing/_components/use-showcase-campaign';

type SmsAsset = {
  id: number;
  template_name: string;
  message: string;
  status: string;
  scheduled_date: string | null;
  delivery_rate: number;
  click_rate: number;
};

function shortDate(value: string | null): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString();
}

export default function SmsCampaignsPage() {
  const { details, showcaseCampaign, loading, error } = useShowcaseCampaign();
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [localError, setLocalError] = useState('');

  const smsList = useMemo(() => {
    const rows = (details?.sms_templates ?? []) as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: asNum(row.id),
      template_name: asText(row.template_name),
      message: asText(row.message),
      status: asText(row.status) || 'Draft',
      scheduled_date: asText(row.scheduled_date) || null,
      delivery_rate: asNum(row.delivery_rate),
      click_rate: asNum(row.click_rate),
    })) as SmsAsset[];
  }, [details?.sms_templates]);

  const avgDeliveryRate = smsList.length ? smsList.reduce((acc, s) => acc + s.delivery_rate, 0) / smsList.length : 0;
  const avgClickRate = smsList.length ? smsList.reduce((acc, s) => acc + s.click_rate, 0) / smsList.length : 0;

  async function markSent(asset: SmsAsset) {
    if (!showcaseCampaign) return;
    setLocalError('');
    setUpdatingId(asset.id);
    try {
      const res = await fetch('/api/marketing/campaign-assets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignId: showcaseCampaign.id,
          assetType: 'sms',
          assetId: asset.id,
          template_name: asset.template_name,
          message: asset.message,
          status: 'Sent',
          sent_date: new Date().toISOString(),
          delivery_rate: asset.delivery_rate,
          click_rate: asset.click_rate,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error ?? 'Failed to update SMS status');
      }

      window.location.reload();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to update SMS status');
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">SMS Campaigns</h1>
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
          <div className="text-xs text-slate-400">SMS Templates</div>
          <div className="text-2xl font-semibold text-slate-100 mt-1">{loading ? '...' : smsList.length}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Avg Delivery Rate</div>
          <div className="text-2xl font-semibold text-emerald-300 mt-1">{loading ? '...' : `${avgDeliveryRate.toFixed(1)}%`}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Avg Click Rate</div>
          <div className="text-2xl font-semibold text-cyan-300 mt-1">{loading ? '...' : `${avgClickRate.toFixed(1)}%`}</div>
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-200">SMS Queue</h2>
          <Link href="/marketing/campaigns" className="text-xs text-blue-300 hover:text-blue-200">
            Create/edit SMS in Campaigns
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-800">
                <th className="py-2 pr-3">Template</th>
                <th className="py-2 pr-3">Message</th>
                <th className="py-2 pr-3">Scheduled</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {!loading && smsList.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">No SMS templates yet.</td>
                </tr>
              )}
              {smsList.map((sms) => {
                const isSent = sms.status.toLowerCase() === 'sent';
                return (
                  <tr key={sms.id} className="border-b border-slate-800/60 text-slate-300">
                    <td className="py-2 pr-3">{sms.template_name || '-'}</td>
                    <td className="py-2 pr-3 max-w-[30rem] truncate">{sms.message || '-'}</td>
                    <td className="py-2 pr-3">{shortDate(sms.scheduled_date)}</td>
                    <td className="py-2 pr-3">{sms.status}</td>
                    <td className="py-2 pr-3 text-right">
                      <button
                        onClick={() => markSent(sms)}
                        disabled={isSent || updatingId === sms.id}
                        className="px-3 py-1.5 rounded-md text-xs bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-700 text-white"
                      >
                        {updatingId === sms.id ? 'Updating...' : isSent ? 'Sent' : 'Mark Sent'}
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
