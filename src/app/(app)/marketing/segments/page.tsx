import { SEGMENT_FILTERS } from '@/lib/marketing-config';

const examples = [
  'Manufacturing Companies',
  'Automation Engineers',
  'Existing Customers',
  'Leads from LinkedIn',
  'Inactive Customers',
];

export default function SegmentsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Segments</h1>
        <p className="text-sm text-slate-400 mt-1">Dynamic contact lists for targeted marketing campaigns.</p>
      </div>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200">Example Segments</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-3">
          {examples.map((item) => (
            <div key={item} className="px-3 py-2 rounded-md bg-slate-800 border border-slate-700 text-sm text-slate-200">{item}</div>
          ))}
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200">Segment Filters</h2>
        <div className="flex flex-wrap gap-2 mt-3">
          {SEGMENT_FILTERS.map((item) => (
            <div key={item} className="px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-xs text-slate-300">{item}</div>
          ))}
        </div>
      </section>
    </div>
  );
}
