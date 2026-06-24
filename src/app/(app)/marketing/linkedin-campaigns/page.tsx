'use client';

import { useMemo } from 'react';
import { asText, useShowcaseCampaign } from '@/app/(app)/marketing/_components/use-showcase-campaign';

type SocialPost = {
  id: number;
  post_title: string;
  platform: string;
  post_content: string;
  status: string;
};

function parseCta(content: string): string {
  const match = content.match(/CTA:\s*(.+)$/im);
  return match ? match[1].trim() : '-';
}

export default function LinkedInCampaignsPage() {
  const { details, showcaseCampaign, loading, error } = useShowcaseCampaign();

  const posts = useMemo(() => {
    const rows = (details?.social_posts ?? []) as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: Number(row.id ?? 0),
      post_title: asText(row.post_title),
      platform: asText(row.platform),
      post_content: asText(row.post_content),
      status: asText(row.status) || 'Planned',
    })) as SocialPost[];
  }, [details?.social_posts]);

  const linkedInPosts = posts.filter((p) => p.platform.toLowerCase() === 'linkedin');
  const planned = linkedInPosts.filter((p) => p.status.toLowerCase() === 'planned').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">LinkedIn Campaigns</h1>
        <p className="text-sm text-slate-400 mt-1">
          {showcaseCampaign ? `B2B campaign content for ${showcaseCampaign.campaign_name}` : 'No campaign selected'}
        </p>
      </div>

      {error && <div className="rounded-lg border border-rose-700 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">{error}</div>}

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">LinkedIn</div>
          <div className="text-2xl font-semibold text-slate-100 mt-1">{loading ? '...' : linkedInPosts.length}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Planned</div>
          <div className="text-2xl font-semibold text-blue-300 mt-1">{loading ? '...' : planned}</div>
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200 mb-4">LinkedIn Content Plan</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-800">
                <th className="py-2 pr-3">Platform</th>
                <th className="py-2 pr-3">Post Title</th>
                <th className="py-2 pr-3">CTA</th>
                <th className="py-2 pr-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {!loading && linkedInPosts.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-500">No LinkedIn campaign posts found.</td>
                </tr>
              )}
              {linkedInPosts.map((post) => (
                <tr key={post.id} className="border-b border-slate-800/60 text-slate-300">
                  <td className="py-2 pr-3">{post.platform || '-'}</td>
                  <td className="py-2 pr-3">{post.post_title || '-'}</td>
                  <td className="py-2 pr-3">{parseCta(post.post_content)}</td>
                  <td className="py-2 pr-3">{post.status || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
