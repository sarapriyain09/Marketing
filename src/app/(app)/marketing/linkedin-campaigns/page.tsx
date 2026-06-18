import { LINKEDIN_STAGES } from '@/lib/marketing-config';

const features = [
  'Target industries',
  'Target job titles',
  'Connection campaigns',
  'Message sequences',
  'Import prospects',
  'Track responses',
  'Create tasks automatically',
];

export default function LinkedInCampaignsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">LinkedIn Campaigns</h1>
        <p className="text-sm text-slate-400 mt-1">Generate B2B leads and move qualified prospects into CRM and Sales automatically.</p>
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
        <h2 className="text-sm font-semibold text-slate-200">Pipeline Stages</h2>
        <div className="flex flex-wrap gap-2 mt-4">
          {LINKEDIN_STAGES.map((step, index) => (
            <div key={step} className="flex items-center gap-2">
              <div className="px-3 py-1.5 rounded-md bg-slate-800 border border-slate-700 text-xs text-slate-200">{step}</div>
              {index < LINKEDIN_STAGES.length - 1 && <span className="text-slate-600">→</span>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
