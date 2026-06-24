'use client';

import { useMemo, useState } from 'react';
import { asText, useShowcaseCampaign } from '@/app/(app)/marketing/_components/use-showcase-campaign';

type YouTubeItem = {
  id: number;
  post_title: string;
  post_content: string;
  scheduled_date: string | null;
  status: string;
};

type TypeFilter = 'all' | 'video' | 'short';
type MonthFilter = 'all' | 'month1' | 'month2' | 'month3';

function contentType(content: string): 'Video' | 'Short' | 'Unknown' {
  const lower = content.toLowerCase();
  if (lower.includes('youtube short')) return 'Short';
  if (lower.includes('youtube video')) return 'Video';
  return 'Unknown';
}

function parseCta(content: string): string {
  const match = content.match(/CTA:\s*(.+)$/im);
  return match ? match[1].trim() : '-';
}

function shortDate(value: string | null): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString();
}

function sequenceNumber(title: string): number | null {
  const match = title.match(/(?:Video|Short)\s*(\d+)/i);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isFinite(n) ? n : null;
}

function monthBucket(title: string): MonthFilter {
  const n = sequenceNumber(title);
  if (!n) return 'all';
  if (n <= 4) return 'month1';
  if (n <= 8) return 'month2';
  return 'month3';
}

export default function YouTubeCampaignsPage() {
  const { details, showcaseCampaign, loading, error } = useShowcaseCampaign();
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [monthFilter, setMonthFilter] = useState<MonthFilter>('all');

  const items = useMemo(() => {
    const rows = (details?.social_posts ?? []) as Array<Record<string, unknown>>;
    return rows
      .map((row) => ({
        id: Number(row.id ?? 0),
        post_title: asText(row.post_title),
        post_content: asText(row.post_content),
        scheduled_date: asText(row.scheduled_date) || null,
        status: asText(row.status) || 'Planned',
        platform: asText(row.platform),
      }))
      .filter((row) => row.platform.toLowerCase() === 'youtube') as YouTubeItem[];
  }, [details?.social_posts]);

  const videos = items.filter((item) => contentType(item.post_content) === 'Video');
  const shorts = items.filter((item) => contentType(item.post_content) === 'Short');

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const t = contentType(item.post_content);
      const typeOk = typeFilter === 'all' || (typeFilter === 'video' && t === 'Video') || (typeFilter === 'short' && t === 'Short');
      const monthOk = monthFilter === 'all' || monthBucket(item.post_title) === monthFilter;
      return typeOk && monthOk;
    });
  }, [items, typeFilter, monthFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">YouTube Campaigns</h1>
        <p className="text-sm text-slate-400 mt-1">
          {showcaseCampaign ? `90-day YouTube authority plan for ${showcaseCampaign.campaign_name}` : 'No campaign selected'}
        </p>
      </div>

      {error && <div className="rounded-lg border border-rose-700 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">{error}</div>}

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Videos</div>
          <div className="text-2xl font-semibold text-red-300 mt-1">{loading ? '...' : videos.length}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Shorts</div>
          <div className="text-2xl font-semibold text-orange-300 mt-1">{loading ? '...' : shorts.length}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Total</div>
          <div className="text-2xl font-semibold text-slate-100 mt-1">{loading ? '...' : items.length}</div>
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-sm font-semibold text-slate-200">90-Day YouTube Schedule</h2>
          <div className="text-xs text-slate-400">Showing {loading ? '...' : filteredItems.length} items</div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-4">
          <button onClick={() => setTypeFilter('all')} className={`px-3 py-1.5 rounded text-xs ${typeFilter === 'all' ? 'bg-red-700 text-white' : 'bg-slate-800 text-slate-200'}`}>All Types</button>
          <button onClick={() => setTypeFilter('video')} className={`px-3 py-1.5 rounded text-xs ${typeFilter === 'video' ? 'bg-red-700 text-white' : 'bg-slate-800 text-slate-200'}`}>Videos</button>
          <button onClick={() => setTypeFilter('short')} className={`px-3 py-1.5 rounded text-xs ${typeFilter === 'short' ? 'bg-red-700 text-white' : 'bg-slate-800 text-slate-200'}`}>Shorts</button>
          <button onClick={() => setMonthFilter('all')} className={`px-3 py-1.5 rounded text-xs ${monthFilter === 'all' ? 'bg-orange-700 text-white' : 'bg-slate-800 text-slate-200'}`}>All Months</button>
          <button onClick={() => setMonthFilter('month1')} className={`px-3 py-1.5 rounded text-xs ${monthFilter === 'month1' ? 'bg-orange-700 text-white' : 'bg-slate-800 text-slate-200'}`}>Month 1</button>
          <button onClick={() => setMonthFilter('month2')} className={`px-3 py-1.5 rounded text-xs ${monthFilter === 'month2' ? 'bg-orange-700 text-white' : 'bg-slate-800 text-slate-200'}`}>Month 2</button>
          <button onClick={() => setMonthFilter('month3')} className={`px-3 py-1.5 rounded text-xs ${monthFilter === 'month3' ? 'bg-orange-700 text-white' : 'bg-slate-800 text-slate-200'}`}>Month 3</button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-800">
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Title</th>
                <th className="py-2 pr-3">Scheduled</th>
                <th className="py-2 pr-3">CTA</th>
                <th className="py-2 pr-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {!loading && filteredItems.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">No YouTube campaign items found.</td>
                </tr>
              )}
              {filteredItems.map((item) => (
                <tr key={item.id} className="border-b border-slate-800/60 text-slate-300">
                  <td className="py-2 pr-3">{contentType(item.post_content)}</td>
                  <td className="py-2 pr-3">{item.post_title || '-'}</td>
                  <td className="py-2 pr-3">{shortDate(item.scheduled_date)}</td>
                  <td className="py-2 pr-3">{parseCta(item.post_content)}</td>
                  <td className="py-2 pr-3">{item.status || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
