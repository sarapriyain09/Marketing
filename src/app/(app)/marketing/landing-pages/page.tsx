const features = ['Templates', 'Hero sections', 'Forms', 'CTA buttons', 'Analytics'];
const examples = ['Book a Demo', 'Download Brochure', 'Request Consultation', 'Request Quote'];

export default function LandingPagesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Landing Pages</h1>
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
        <h2 className="text-sm font-semibold text-slate-200">Suggested Pages</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-3">
          {examples.map((item) => (
            <div key={item} className="px-3 py-2 rounded-md bg-emerald-900/25 border border-emerald-700 text-sm text-emerald-200">{item}</div>
          ))}
        </div>
      </section>
    </div>
  );
}
