'use client';

import { useEffect, useState } from 'react';
import { LEAD_FLOW } from '@/lib/marketing-config';

type MarketingAnalytics = {
  totalCampaigns: number;
  activeCampaigns: number;
  marketingLeads: number;
  campaignRoi: number;
  leadsGenerated: number;
  costPerLead: number;
  openRate: number;
  clickRate: number;
  conversionRate: number;
  revenueGenerated: number;
};

const DEFAULT_ANALYTICS: MarketingAnalytics = {
  totalCampaigns: 0,
  activeCampaigns: 0,
  marketingLeads: 0,
  campaignRoi: 0,
  leadsGenerated: 0,
  costPerLead: 0,
  openRate: 0,
  clickRate: 0,
  conversionRate: 0,
  revenueGenerated: 0,
};

function pct(value: number) {
  return `${Number(value || 0).toFixed(1)}%`;
}

export default function MarketingDashboardPage() {
  const [data, setData] = useState<MarketingAnalytics>(DEFAULT_ANALYTICS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/marketing/analytics')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed to load analytics'))))
      .then((rows: MarketingAnalytics) => setData({ ...DEFAULT_ANALYTICS, ...rows }))
      .catch(() => setData(DEFAULT_ANALYTICS))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Marketing Dashboard</h1>
        <p className="text-sm text-slate-400 mt-1">Generate, capture, and nurture leads while continuously feeding Sales.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Total Campaigns</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">{loading ? '...' : data.totalCampaigns}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Active Campaigns</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{loading ? '...' : data.activeCampaigns}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Leads Generated</div>
          <div className="text-2xl font-bold text-cyan-400 mt-1">{loading ? '...' : data.leadsGenerated}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Revenue Generated</div>
          <div className="text-2xl font-bold text-amber-400 mt-1">{loading ? '...' : `£${Math.round(data.revenueGenerated).toLocaleString()}`}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Campaign ROI</div>
          <div className="text-2xl font-bold text-violet-300 mt-1">{loading ? '...' : pct(data.campaignRoi)}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Cost Per Lead</div>
          <div className="text-2xl font-bold text-rose-300 mt-1">{loading ? '...' : `£${Number(data.costPerLead || 0).toFixed(2)}`}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Marketing Leads in CRM</div>
          <div className="text-2xl font-bold text-blue-300 mt-1">{loading ? '...' : data.marketingLeads}</div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200">Core Performance</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
          <div className="bg-slate-800 border border-slate-700 rounded-lg p-3">
            <div className="text-xs text-slate-400">Open Rate</div>
            <div className="text-xl font-semibold text-slate-100">{loading ? '...' : pct(data.openRate)}</div>
          </div>
          <div className="bg-slate-800 border border-slate-700 rounded-lg p-3">
            <div className="text-xs text-slate-400">Click Rate</div>
            <div className="text-xl font-semibold text-slate-100">{loading ? '...' : pct(data.clickRate)}</div>
          </div>
          <div className="bg-slate-800 border border-slate-700 rounded-lg p-3">
            <div className="text-xs text-slate-400">Conversion Rate</div>
            <div className="text-xl font-semibold text-slate-100">{loading ? '...' : pct(data.conversionRate)}</div>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200">Lead Flow</h2>
        <p className="text-xs text-slate-400 mt-1">Marketing should feed Sales continuously.</p>
        <div className="flex flex-wrap gap-2 mt-4">
          {LEAD_FLOW.map((step, index) => (
            <div key={step} className="flex items-center gap-2">
              <div className="px-3 py-1.5 rounded-md bg-slate-800 border border-slate-700 text-xs text-slate-200">{step}</div>
              {index < LEAD_FLOW.length - 1 && <span className="text-slate-600">→</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
