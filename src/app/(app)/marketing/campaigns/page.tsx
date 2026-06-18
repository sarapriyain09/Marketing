'use client';

import { useEffect, useState } from 'react';
import { CAMPAIGN_STATUSES, CAMPAIGN_TYPES } from '@/lib/marketing-config';

type CampaignType = (typeof CAMPAIGN_TYPES)[number];
type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

type MarketingCampaign = {
  id: number;
  campaign_name: string;
  type: CampaignType;
  start_date: string | null;
  end_date: string | null;
  status: CampaignStatus;
  owner_user_id: number | null;
  owner_name: string | null;
  budget: number | null;
  target_audience: string | null;
  leads_generated: number;
  open_rate: number;
  click_rate: number;
  conversion_rate: number;
  created_at: string;
  updated_at: string;
};

const INITIAL_FORM = {
  campaign_name: '',
  type: 'multi-channel' as CampaignType,
  start_date: '',
  end_date: '',
  status: 'draft' as CampaignStatus,
  budget: '',
  target_audience: '',
};

export default function MarketingCampaignsPage() {
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState(INITIAL_FORM);

  async function loadCampaigns() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/marketing/campaigns');
      if (!res.ok) throw new Error('Failed to load campaigns');
      const rows = (await res.json()) as MarketingCampaign[];
      setCampaigns(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load campaigns');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetch('/api/marketing/campaigns')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed to load campaigns'))))
      .then((rows: MarketingCampaign[]) => {
        setCampaigns(Array.isArray(rows) ? rows : []);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Failed to load campaigns');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  async function createCampaign() {
    if (!form.campaign_name.trim()) {
      setError('Campaign Name is required.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const payload = {
        campaign_name: form.campaign_name.trim(),
        type: form.type,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        status: form.status,
        budget: form.budget ? Number(form.budget) : null,
        target_audience: form.target_audience.trim() || null,
      };

      const res = await fetch('/api/marketing/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error ?? 'Campaign creation failed');
      }

      const created = (await res.json()) as MarketingCampaign;
      setCampaigns((prev) => [created, ...prev]);
      setForm(INITIAL_FORM);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Campaign creation failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Campaigns</h1>
        <p className="text-sm text-slate-400 mt-1">Central place for all marketing campaigns.</p>
      </div>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-200">Create Campaign</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          <input
            value={form.campaign_name}
            onChange={(e) => setForm((prev) => ({ ...prev, campaign_name: e.target.value }))}
            placeholder="Campaign Name"
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
          />

          <select
            value={form.type}
            onChange={(e) => setForm((prev) => ({ ...prev, type: e.target.value as CampaignType }))}
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
          >
            {CAMPAIGN_TYPES.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>

          <select
            value={form.status}
            onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value as CampaignStatus }))}
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
          >
            {CAMPAIGN_STATUSES.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>

          <input
            value={form.budget}
            onChange={(e) => setForm((prev) => ({ ...prev, budget: e.target.value }))}
            type="number"
            min={0}
            step="0.01"
            placeholder="Budget"
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
          />

          <input
            value={form.start_date}
            onChange={(e) => setForm((prev) => ({ ...prev, start_date: e.target.value }))}
            type="date"
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
          />

          <input
            value={form.end_date}
            onChange={(e) => setForm((prev) => ({ ...prev, end_date: e.target.value }))}
            type="date"
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
          />

          <input
            value={form.target_audience}
            onChange={(e) => setForm((prev) => ({ ...prev, target_audience: e.target.value }))}
            placeholder="Target Audience"
            className="md:col-span-2 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={createCampaign}
            disabled={saving}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-white text-sm rounded-lg"
          >
            {saving ? 'Saving...' : 'Create Campaign'}
          </button>
          {error && <span className="text-xs text-rose-300">{error}</span>}
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-sm font-semibold text-slate-200">Campaign List</h2>
          <button onClick={loadCampaigns} className="text-xs text-blue-300 hover:text-blue-200">Refresh</button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-800">
                <th className="py-2 pr-3">Campaign Name</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Dates</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Owner</th>
                <th className="py-2 pr-3">Budget</th>
                <th className="py-2 pr-3">Target Audience</th>
                <th className="py-2 pr-3">Metrics</th>
              </tr>
            </thead>
            <tbody>
              {!loading && campaigns.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-500">No campaigns yet.</td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-500">Loading campaigns...</td>
                </tr>
              )}
              {campaigns.map((campaign) => (
                <tr key={campaign.id} className="border-b border-slate-800/60 text-slate-200">
                  <td className="py-2 pr-3 font-medium">{campaign.campaign_name}</td>
                  <td className="py-2 pr-3 uppercase text-xs">{campaign.type}</td>
                  <td className="py-2 pr-3 text-xs">
                    {campaign.start_date || '—'} to {campaign.end_date || '—'}
                  </td>
                  <td className="py-2 pr-3 capitalize">{campaign.status}</td>
                  <td className="py-2 pr-3">{campaign.owner_name || 'Unassigned'}</td>
                  <td className="py-2 pr-3">{campaign.budget ? `£${campaign.budget.toLocaleString()}` : '—'}</td>
                  <td className="py-2 pr-3">{campaign.target_audience || '—'}</td>
                  <td className="py-2 pr-3 text-xs text-slate-300">
                    Leads: {campaign.leads_generated} | Open: {campaign.open_rate}% | Click: {campaign.click_rate}% | Conv: {campaign.conversion_rate}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
