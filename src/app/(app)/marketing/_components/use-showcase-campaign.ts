import { useEffect, useMemo, useState } from 'react';

export type CampaignListItem = {
  id: number;
  campaign_name: string;
  campaign_type: string;
  stage: string;
  status: string;
  owner_name: string | null;
  start_date: string | null;
  end_date: string | null;
  email_templates_count?: number;
  sms_templates_count?: number;
  social_posts_count?: number;
  landing_pages_count?: number;
  tasks_count?: number;
};

export type CampaignDetails = CampaignListItem & {
  description?: string | null;
  objective?: string | null;
  email_templates: Array<Record<string, unknown>>;
  sms_templates: Array<Record<string, unknown>>;
  social_posts: Array<Record<string, unknown>>;
  landing_pages: Array<Record<string, unknown>>;
  forms: Array<Record<string, unknown>>;
  tasks: Array<Record<string, unknown>>;
  timeline: Array<Record<string, unknown>>;
  analytics?: Record<string, unknown> | null;
};

const SHOWCASE_NAME = 'Velynxia AI Media Launch';

export function asText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  return '';
}

export function asNum(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function useShowcaseCampaign() {
  const [campaigns, setCampaigns] = useState<CampaignListItem[]>([]);
  const [details, setDetails] = useState<CampaignDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const showcaseCampaign = useMemo(() => {
    const byName = campaigns.find((item) => item.campaign_name === SHOWCASE_NAME);
    if (byName) return byName;
    return campaigns[0] ?? null;
  }, [campaigns]);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      setLoading(true);
      setError('');
      try {
        const listRes = await fetch('/api/marketing/campaigns');
        if (!listRes.ok) throw new Error('Failed to load campaigns');
        const list = (await listRes.json()) as CampaignListItem[];
        const all = Array.isArray(list) ? list : [];
        if (cancelled) return;
        setCampaigns(all);

        const target = all.find((item) => item.campaign_name === SHOWCASE_NAME) ?? all[0];
        if (!target) {
          setDetails(null);
          return;
        }

        const detailsRes = await fetch(`/api/marketing/campaigns?id=${target.id}`);
        if (!detailsRes.ok) throw new Error('Failed to load campaign details');
        const data = (await detailsRes.json()) as CampaignDetails;
        if (!cancelled) setDetails(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load campaign data');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, []);

  return {
    campaigns,
    details,
    showcaseCampaign,
    loading,
    error,
  };
}
