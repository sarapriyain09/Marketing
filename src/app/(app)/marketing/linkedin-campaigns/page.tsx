'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { LINKEDIN_STAGES } from '@/lib/marketing-config';
import type { Lead } from '@/lib/types';

type LinkedInAssistFields = {
  decision_maker_role?: string | null;
  contact_name?: string | null;
  linkedin_profile_url?: string | null;
  linkedin_search_url?: string | null;
  connection_message?: string | null;
  follow_up_message?: string | null;
};

type LinkedInAssistResponse = {
  answer?: string;
  fields?: LinkedInAssistFields;
  usedWebSearch?: boolean;
  error?: string;
};

function LinkedInAssistModal({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [answer, setAnswer] = useState('');
  const [fields, setFields] = useState<LinkedInAssistFields>({});

  useEffect(() => {
    let cancelled = false;

    async function run() {
      setLoading(true);
      setError('');
      try {
        const res = await fetch('/api/ai/linkedin-prospect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ leadId: lead.id }),
        });
        const data = (await res.json().catch(() => ({}))) as LinkedInAssistResponse;
        if (!res.ok) throw new Error(data.error ?? 'Failed to generate LinkedIn assist');
        if (!cancelled) {
          setAnswer(data.answer ?? 'No summary returned.');
          setFields(data.fields ?? {});
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to generate LinkedIn assist');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [lead.id]);

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-2xl shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">AI LinkedIn Assist</h3>
            <p className="text-xs text-slate-400">{lead.company_name}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">Close</button>
        </div>
        <div className="p-5 space-y-4 max-h-[70vh] overflow-auto">
          {loading && <p className="text-sm text-slate-400">Generating contact and message suggestions...</p>}
          {error && <p className="text-sm text-rose-300">{error}</p>}
          {!loading && !error && (
            <>
              <div className="bg-slate-800 border border-slate-700 rounded-lg p-3">
                <p className="text-xs text-slate-400 mb-1">Summary</p>
                <p className="text-sm text-slate-100 whitespace-pre-wrap">{answer}</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-slate-800 border border-slate-700 rounded-lg p-3">
                  <p className="text-xs text-slate-400">Decision-maker role</p>
                  <p className="text-sm text-slate-100 mt-1">{fields.decision_maker_role ?? 'Not found'}</p>
                </div>
                <div className="bg-slate-800 border border-slate-700 rounded-lg p-3">
                  <p className="text-xs text-slate-400">Suggested contact</p>
                  <p className="text-sm text-slate-100 mt-1">{fields.contact_name ?? 'Not found'}</p>
                </div>
              </div>
              <div className="bg-slate-800 border border-slate-700 rounded-lg p-3 space-y-2">
                <p className="text-xs text-slate-400">LinkedIn links</p>
                {fields.linkedin_profile_url ? (
                  <a className="text-blue-300 hover:text-blue-200 text-sm break-all block" href={fields.linkedin_profile_url} target="_blank" rel="noreferrer">
                    {fields.linkedin_profile_url}
                  </a>
                ) : (
                  <p className="text-sm text-slate-500">No profile URL found.</p>
                )}
                {fields.linkedin_search_url ? (
                  <a className="text-blue-300 hover:text-blue-200 text-sm break-all block" href={fields.linkedin_search_url} target="_blank" rel="noreferrer">
                    {fields.linkedin_search_url}
                  </a>
                ) : null}
              </div>
              <div className="bg-slate-800 border border-slate-700 rounded-lg p-3">
                <p className="text-xs text-slate-400 mb-1">Connection message</p>
                <p className="text-sm text-slate-100 whitespace-pre-wrap">{fields.connection_message ?? 'No message generated.'}</p>
              </div>
              <div className="bg-slate-800 border border-slate-700 rounded-lg p-3">
                <p className="text-xs text-slate-400 mb-1">Follow-up message</p>
                <p className="text-sm text-slate-100 whitespace-pre-wrap">{fields.follow_up_message ?? 'No follow-up generated.'}</p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LinkedInCampaignsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [assistLead, setAssistLead] = useState<Lead | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  async function loadLeads(q = '') {
    setLoading(true);
    setError('');
    try {
      const query = q.trim() ? `?search=${encodeURIComponent(q.trim())}` : '';
      const res = await fetch(`/api/leads${query}`);
      if (!res.ok) throw new Error('Failed to load leads');
      const rows = (await res.json()) as Lead[];
      setLeads(Array.isArray(rows) ? rows : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load leads');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLeads();
  }, []);

  async function moveToContacted(lead: Lead) {
    setUpdatingId(lead.id);
    setError('');
    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage: 'contacted', source: 'linkedin' }),
      });
      if (!res.ok) throw new Error('Failed to update lead');
      await loadLeads(search);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update lead');
    } finally {
      setUpdatingId(null);
    }
  }

  const linkedInCount = leads.filter((lead) => (lead.source === 'linkedin') || Boolean(lead.linkedin_url)).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">LinkedIn Campaigns</h1>
        <p className="text-sm text-slate-400 mt-1">Live LinkedIn outreach workspace with lead actions and AI message generation.</p>
      </div>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company, email, location"
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 min-w-[260px]"
          />
          <button onClick={() => loadLeads(search)} className="px-3 py-2 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded-lg">
            Search
          </button>
          <button onClick={() => { setSearch(''); loadLeads(''); }} className="px-3 py-2 text-sm bg-slate-700 hover:bg-slate-600 text-slate-100 rounded-lg">
            Reset
          </button>
          <span className="text-xs text-slate-400">Showing {leads.length} leads ({linkedInCount} with LinkedIn signal)</span>
        </div>

        {error && <p className="text-xs text-rose-300 mb-3">{error}</p>}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-800">
                <th className="py-2 pr-3">Company</th>
                <th className="py-2 pr-3">Contact</th>
                <th className="py-2 pr-3">Source</th>
                <th className="py-2 pr-3">Stage</th>
                <th className="py-2 pr-3">LinkedIn</th>
                <th className="py-2 pr-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {!loading && leads.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">No leads found.</td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">Loading leads...</td>
                </tr>
              )}
              {!loading && leads.map((lead) => (
                <tr key={lead.id} className="border-b border-slate-850 hover:bg-slate-850/50">
                  <td className="py-2 pr-3 text-slate-100">{lead.company_name}</td>
                  <td className="py-2 pr-3 text-slate-300">{lead.contact_name || lead.email || '-'}</td>
                  <td className="py-2 pr-3 text-slate-300">{lead.source || '-'}</td>
                  <td className="py-2 pr-3 text-slate-300">{lead.stage}</td>
                  <td className="py-2 pr-3">
                    {lead.linkedin_url ? (
                      <a className="text-blue-300 hover:text-blue-200 text-xs break-all" href={lead.linkedin_url} target="_blank" rel="noreferrer">
                        Profile
                      </a>
                    ) : (
                      <span className="text-slate-600 text-xs">No link</span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button onClick={() => setAssistLead(lead)} className="px-2.5 py-1.5 text-xs bg-indigo-700 hover:bg-indigo-600 text-white rounded-lg">
                        AI LinkedIn
                      </button>
                      <button
                        onClick={() => moveToContacted(lead)}
                        disabled={updatingId === lead.id}
                        className="px-2.5 py-1.5 text-xs bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-700 text-white rounded-lg"
                      >
                        {updatingId === lead.id ? 'Updating...' : 'Mark Contacted'}
                      </button>
                      <Link href={`/leads/${lead.id}`} className="px-2.5 py-1.5 text-xs bg-slate-700 hover:bg-slate-600 text-slate-100 rounded-lg">
                        Open
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200">Pipeline Stages</h2>
        <div className="flex flex-wrap gap-2 mt-4">
          {LINKEDIN_STAGES.map((step, index) => (
            <div key={step} className="flex items-center gap-2">
              <div className="px-3 py-1.5 rounded-md bg-slate-800 border border-slate-700 text-xs text-slate-200">{step}</div>
              {index < LINKEDIN_STAGES.length - 1 && <span className="text-slate-600">-&gt;</span>}
            </div>
          ))}
        </div>
      </section>

      {assistLead && <LinkedInAssistModal lead={assistLead} onClose={() => setAssistLead(null)} />}
    </div>
  );
}
