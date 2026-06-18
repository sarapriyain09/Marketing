'use client';

import { useEffect, useState } from 'react';

type AnalyticsPayload = {
  campaignRoi: number;
  leadsGenerated: number;
  costPerLead: number;
  openRate: number;
  clickRate: number;
  conversionRate: number;
  revenueGenerated: number;
};

const EMPTY: AnalyticsPayload = {
  campaignRoi: 0,
  leadsGenerated: 0,
  costPerLead: 0,
  openRate: 0,
  clickRate: 0,
  conversionRate: 0,
  revenueGenerated: 0,
};

export default function MarketingAnalyticsPage() {
  const [data, setData] = useState<AnalyticsPayload>(EMPTY);

  useEffect(() => {
    fetch('/api/marketing/analytics')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed to load analytics'))))
      .then((rows: AnalyticsPayload) => setData({ ...EMPTY, ...rows }))
      .catch(() => setData(EMPTY));
  }, []);

  const cards = [
    { label: 'Campaign ROI', value: `${data.campaignRoi.toFixed(1)}%` },
    { label: 'Leads Generated', value: data.leadsGenerated.toLocaleString() },
    { label: 'Cost Per Lead', value: `£${data.costPerLead.toFixed(2)}` },
    { label: 'Open Rate', value: `${data.openRate.toFixed(1)}%` },
    { label: 'Click Rate', value: `${data.clickRate.toFixed(1)}%` },
    { label: 'Conversion Rate', value: `${data.conversionRate.toFixed(1)}%` },
    { label: 'Revenue Generated', value: `£${Math.round(data.revenueGenerated).toLocaleString()}` },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Analytics</h1>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {cards.map((card) => (
          <div key={card.label} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">{card.label}</div>
            <div className="text-2xl font-semibold text-slate-100 mt-1">{card.value}</div>
          </div>
        ))}
      </section>
    </div>
  );
}
