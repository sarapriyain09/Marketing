const formTypes = ['Contact Form', 'Newsletter Form', 'Demo Request Form'];
const features = ['Drag-and-drop builder', 'Field validation', 'Spam protection', 'Hidden source tracking'];

export default function MarketingFormsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Forms</h1>
        <p className="text-sm text-slate-400 mt-1">Lead capture forms that automatically create Lead, Contact, and Activity records.</p>
      </div>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200">Form Types</h2>
        <div className="flex flex-wrap gap-2 mt-3">
          {formTypes.map((item) => (
            <div key={item} className="px-3 py-1.5 rounded-full bg-blue-900/30 border border-blue-700 text-xs text-blue-200">{item}</div>
          ))}
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200">Builder Features</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-3">
          {features.map((item) => (
            <div key={item} className="px-3 py-2 rounded-md bg-slate-800 border border-slate-700 text-sm text-slate-200">{item}</div>
          ))}
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200">Submission API</h2>
        <p className="text-sm text-slate-400 mt-1">Use POST /api/marketing/forms/submit to capture and route submissions into CRM.</p>
      </section>
    </div>
  );
}
