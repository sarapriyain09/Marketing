const features = [
  'Email templates',
  'Personalization',
  'Bulk email',
  'Scheduling',
  'Open tracking',
  'Click tracking',
  'Unsubscribe handling',
];

const metrics = ['Delivered', 'Opened', 'Clicked', 'Replied', 'Converted'];

export default function EmailCampaignsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Email Campaigns</h1>
      </div>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200">Features</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-3">
          {features.map((item) => (
            <div key={item} className="px-3 py-2 rounded-md bg-slate-800 border border-slate-700 text-sm text-slate-200">{item}</div>
          ))}
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200">Campaign Metrics</h2>
        <div className="flex flex-wrap gap-2 mt-3">
          {metrics.map((item) => (
            <div key={item} className="px-3 py-1.5 rounded-full bg-blue-900/40 border border-blue-700 text-xs text-blue-200">{item}</div>
          ))}
        </div>
      </section>
    </div>
  );
}
