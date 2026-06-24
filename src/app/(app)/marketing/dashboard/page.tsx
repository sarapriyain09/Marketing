'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { LEAD_FLOW } from '@/lib/marketing-config';

type MarketingAnalytics = {
  total_campaigns: number;
  active_campaigns: number;
  leads_generated: number;
  email_open_rate: number;
  sms_sent: number;
  landing_page_visits: number;
  demo_requests: number;
  conversion_rate: number;
  campaign_summaries: CampaignSummary[];
};

type CampaignSummary = {
  id: number;
  campaign_name: string;
  status: string;
  stage: string;
  linkedin_posts: number;
  social_posts: number;
  blog_posts: number;
  youtube_posts: number;
  tasks_total: number;
  tasks_completed: number;
};

const DEFAULT_ANALYTICS: MarketingAnalytics = {
  total_campaigns: 0,
  active_campaigns: 0,
  leads_generated: 0,
  email_open_rate: 0,
  sms_sent: 0,
  landing_page_visits: 0,
  demo_requests: 0,
  conversion_rate: 0,
  campaign_summaries: [],
};

function pct(value: number) {
  return `${Number(value || 0).toFixed(1)}%`;
}

export default function MarketingDashboardPage() {
  const [data, setData] = useState<MarketingAnalytics>(DEFAULT_ANALYTICS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/marketing/campaign-dashboard')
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
          <div className="text-2xl font-bold text-slate-100 mt-1">{loading ? '...' : data.total_campaigns}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Active Campaigns</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{loading ? '...' : data.active_campaigns}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Leads Generated</div>
          <div className="text-2xl font-bold text-cyan-400 mt-1">{loading ? '...' : data.leads_generated}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Demo Requests</div>
          <div className="text-2xl font-bold text-amber-400 mt-1">{loading ? '...' : data.demo_requests}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Email Open Rate</div>
          <div className="text-2xl font-bold text-violet-300 mt-1">{loading ? '...' : pct(data.email_open_rate)}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">SMS Sent</div>
          <div className="text-2xl font-bold text-rose-300 mt-1">{loading ? '...' : data.sms_sent}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Landing Page Visits</div>
          <div className="text-2xl font-bold text-blue-300 mt-1">{loading ? '...' : data.landing_page_visits}</div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200">Campaign Conversion</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
          <div className="bg-slate-800 border border-slate-700 rounded-lg p-3">
            <div className="text-xs text-slate-400">Open Rate</div>
            <div className="text-xl font-semibold text-slate-100">{loading ? '...' : pct(data.email_open_rate)}</div>
          </div>
          <div className="bg-slate-800 border border-slate-700 rounded-lg p-3">
            <div className="text-xs text-slate-400">Demo Requests</div>
            <div className="text-xl font-semibold text-slate-100">{loading ? '...' : data.demo_requests}</div>
          </div>
          <div className="bg-slate-800 border border-slate-700 rounded-lg p-3">
            <div className="text-xs text-slate-400">Conversion Rate</div>
            <div className="text-xl font-semibold text-slate-100">{loading ? '...' : pct(data.conversion_rate)}</div>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-200">Campaign Summary</h2>
          <span className="text-xs text-slate-400">LinkedIn, Social, Blog, YouTube, and task progress</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-800">
                <th className="py-2 pr-3">Campaign</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Stage</th>
                <th className="py-2 pr-3">LinkedIn</th>
                <th className="py-2 pr-3">Social</th>
                <th className="py-2 pr-3">Blog</th>
                <th className="py-2 pr-3">YouTube</th>
                <th className="py-2 pr-3">Tasks</th>
              </tr>
            </thead>
            <tbody>
              {!loading && data.campaign_summaries.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-4 text-center text-slate-500">No campaign summary data yet.</td>
                </tr>
              )}
              {(loading ? [] : data.campaign_summaries).map((row) => (
                <tr key={row.id} className="border-b border-slate-800/60 text-slate-300">
                  <td className="py-2 pr-3 text-slate-100">
                    <Link href={`/marketing/campaigns?campaignId=${row.id}`} className="text-blue-300 hover:text-blue-200 underline underline-offset-2">
                      {row.campaign_name || '-'}
                    </Link>
                  </td>
                  <td className="py-2 pr-3">{row.status || '-'}</td>
                  <td className="py-2 pr-3">{row.stage || '-'}</td>
                  <td className="py-2 pr-3">{row.linkedin_posts}</td>
                  <td className="py-2 pr-3">{row.social_posts}</td>
                  <td className="py-2 pr-3">{row.blog_posts}</td>
                  <td className="py-2 pr-3">{row.youtube_posts}</td>
                  <td className="py-2 pr-3">{row.tasks_completed}/{row.tasks_total}</td>
                </tr>
              ))}
            </tbody>
          </table>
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
