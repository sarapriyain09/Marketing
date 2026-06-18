const primaryFlow = [
  'Form Submitted',
  'Create Lead',
  'Send Welcome Email',
  'Wait 2 Days',
  'Create Follow-up Task',
  'Send LinkedIn Message',
  'Assign to Sales',
];

const otherWorkflows = ['New Contact', 'Birthday', 'Quote Sent', 'Customer Inactive', 'Meeting Completed'];

export default function AutomationsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Marketing Automations</h1>
      </div>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200">Primary Workflow</h2>
        <div className="flex flex-wrap gap-2 mt-4">
          {primaryFlow.map((step, index) => (
            <div key={step} className="flex items-center gap-2">
              <div className="px-3 py-1.5 rounded-md bg-slate-800 border border-slate-700 text-xs text-slate-200">{step}</div>
              {index < primaryFlow.length - 1 && <span className="text-slate-600">→</span>}
            </div>
          ))}
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200">Other Workflows</h2>
        <div className="flex flex-wrap gap-2 mt-3">
          {otherWorkflows.map((item) => (
            <div key={item} className="px-3 py-1.5 rounded-full bg-violet-900/30 border border-violet-700 text-xs text-violet-200">{item}</div>
          ))}
        </div>
      </section>
    </div>
  );
}
