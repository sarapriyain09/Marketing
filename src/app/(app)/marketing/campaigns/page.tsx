'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';

type Campaign = {
  id: number;
  campaign_name: string;
  campaign_type: string;
  stage: string;
  status: string;
  start_date: string | null;
  end_date: string | null;
  owner_name: string | null;
};

type CampaignDetails = Campaign & {
  email_templates: Array<Record<string, unknown>>;
  sms_templates: Array<Record<string, unknown>>;
  social_posts: Array<Record<string, unknown>>;
  landing_pages: Array<Record<string, unknown>>;
  forms: Array<Record<string, unknown>>;
  tasks: Array<Record<string, unknown>>;
  timeline: Array<Record<string, unknown>>;
};

type AssetType = 'email' | 'sms' | 'social' | 'landing' | 'form' | 'task';

type EditingAsset = {
  assetType: AssetType;
  assetId: number;
} | null;

type InlineEditState = {
  assetType: AssetType;
  assetId: number;
  draft: Record<string, unknown>;
  slugManuallyEdited: boolean;
} | null;

const DEFAULT_CAMPAIGN_FORM = {
  campaign_name: 'Velynxia AI Media Suite Launch',
  campaign_type: 'Product Launch',
  stage: 'Active',
  status: 'active',
  type: 'multi-channel',
  description: 'Product launch campaign managed from Marketing dashboard.',
  objective: 'Generate demo requests and early adopters',
  start_date: '',
  end_date: '',
  owner_name: 'Marketing Team',
};

const DEFAULT_ASSET_FORM = {
  assetType: 'email' as AssetType,
  template_name: '',
  subject: '',
  body: '',
  message: '',
  post_title: '',
  platform: 'LinkedIn',
  post_content: '',
  page_name: '',
  url_slug: '',
  headline: '',
  description: '',
  cta: '',
  form_name: '',
  fields_csv: 'name,email,company,role',
  task_name: '',
  assigned_to: '',
  due_date: '',
  status: 'Draft',
};

function valueAsString(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  return '';
}

function valueAsNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function draftString(draft: Record<string, unknown>, key: string): string {
  if (key === 'fields' && Array.isArray(draft.fields)) {
    return draft.fields.map((field) => valueAsString(field)).join(',');
  }
  return valueAsString(draft[key]);
}

function isNumericKey(key: string): boolean {
  return [
    'open_rate',
    'click_rate',
    'sent_count',
    'delivery_rate',
    'engagement',
    'visits',
    'conversions',
    'conversion_rate',
    'submissions',
  ].includes(key);
}

function isDateKey(key: string): boolean {
  return ['due_date', 'scheduled_date', 'sent_date', 'published_date'].includes(key);
}

function isTextareaKey(key: string): boolean {
  return ['body', 'message', 'post_content', 'description'].includes(key);
}

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getInlineValidationError(assetType: AssetType, draft: Record<string, unknown>): string | null {
  if (assetType === 'email') {
    if (!valueAsString(draft.template_name).trim()) return 'Template is required.';
    if (!valueAsString(draft.subject).trim()) return 'Subject is required.';
    if (!valueAsString(draft.body).trim()) return 'Body is required.';
    return null;
  }

  if (assetType === 'sms') {
    if (!valueAsString(draft.template_name).trim()) return 'Template is required.';
    if (!valueAsString(draft.message).trim()) return 'Message is required.';
    return null;
  }

  if (assetType === 'social') {
    if (!valueAsString(draft.post_title).trim()) return 'Post title is required.';
    if (!valueAsString(draft.platform).trim()) return 'Platform is required.';
    if (!valueAsString(draft.post_content).trim()) return 'Post content is required.';
    return null;
  }

  if (assetType === 'landing') {
    if (!valueAsString(draft.page_name).trim()) return 'Page name is required.';
    if (!valueAsString(draft.url_slug).trim()) return 'URL slug is required.';
    if (!valueAsString(draft.headline).trim()) return 'Headline is required.';
    return null;
  }

  if (assetType === 'form') {
    if (!valueAsString(draft.form_name).trim()) return 'Form name is required.';
    return null;
  }

  if (!valueAsString(draft.task_name).trim()) return 'Task name is required.';
  return null;
}

function isRequiredInlineField(assetType: AssetType, key: string): boolean {
  if (assetType === 'email') return ['template_name', 'subject', 'body'].includes(key);
  if (assetType === 'sms') return ['template_name', 'message'].includes(key);
  if (assetType === 'social') return ['post_title', 'platform', 'post_content'].includes(key);
  if (assetType === 'landing') return ['page_name', 'url_slug', 'headline'].includes(key);
  if (assetType === 'form') return ['form_name'].includes(key);
  return ['task_name'].includes(key);
}

export default function MarketingCampaignsPage() {
  const searchParams = useSearchParams();
  const campaignIdFromQuery = Number(searchParams.get('campaignId') || '');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [details, setDetails] = useState<CampaignDetails | null>(null);
  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [campaignForm, setCampaignForm] = useState(DEFAULT_CAMPAIGN_FORM);
  const [assetForm, setAssetForm] = useState(DEFAULT_ASSET_FORM);
  const [editingAsset, setEditingAsset] = useState<EditingAsset>(null);
  const [inlineEdit, setInlineEdit] = useState<InlineEditState>(null);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiForm, setAiForm] = useState({
    goal: 'Generate qualified demo requests',
    audience: 'B2B decision makers',
    duration: '30',
    budget: '5000',
  });

  const selectedCampaign = useMemo(
    () => campaigns.find((campaign) => campaign.id === selectedCampaignId) ?? null,
    [campaigns, selectedCampaignId]
  );

  const inlineValidationError = useMemo(() => {
    if (!inlineEdit) return null;
    return getInlineValidationError(inlineEdit.assetType, inlineEdit.draft);
  }, [inlineEdit]);

  async function loadCampaigns() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/marketing/campaigns');
      if (!res.ok) throw new Error('Failed to load campaigns');
      const rows = (await res.json()) as Campaign[];
      const next = Array.isArray(rows) ? rows : [];
      setCampaigns(next);
      if (Number.isFinite(campaignIdFromQuery) && campaignIdFromQuery > 0 && next.some((campaign) => campaign.id === campaignIdFromQuery)) {
        setSelectedCampaignId(campaignIdFromQuery);
      } else if (!selectedCampaignId && next.length > 0) {
        setSelectedCampaignId(next[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load campaigns');
    } finally {
      setLoading(false);
    }
  }

  async function loadCampaignDetails(campaignId: number) {
    setError('');
    try {
      const res = await fetch(`/api/marketing/campaigns?id=${campaignId}`);
      if (!res.ok) throw new Error('Failed to load campaign details');
      const data = (await res.json()) as CampaignDetails;
      setDetails(data);
    } catch (err) {
      setDetails(null);
      setError(err instanceof Error ? err.message : 'Failed to load campaign details');
    }
  }

  useEffect(() => {
    loadCampaigns();
  }, [campaignIdFromQuery]);

  useEffect(() => {
    if (selectedCampaignId) {
      loadCampaignDetails(selectedCampaignId);
    }
  }, [selectedCampaignId]);

  async function createCampaign() {
    if (!campaignForm.campaign_name.trim()) {
      setError('Campaign Name is required.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        campaign_name: campaignForm.campaign_name.trim(),
        campaign_type: campaignForm.campaign_type,
        stage: campaignForm.stage,
        status: campaignForm.status,
        type: campaignForm.type,
        description: campaignForm.description,
        objective: campaignForm.objective,
        start_date: campaignForm.start_date || null,
        end_date: campaignForm.end_date || null,
        owner_name: campaignForm.owner_name || null,
      };

      const res = await fetch('/api/marketing/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error ?? 'Campaign creation failed');
      }

      const created = (await res.json()) as Campaign;
      setCampaignForm(DEFAULT_CAMPAIGN_FORM);
      await loadCampaigns();
      setSelectedCampaignId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Campaign creation failed');
    } finally {
      setSaving(false);
    }
  }

  function resetAssetForm() {
    setAssetForm(DEFAULT_ASSET_FORM);
    setEditingAsset(null);
  }

  function startInlineEdit(assetType: AssetType, item: Record<string, unknown>) {
    const nextDraft = { ...item };
    if (Array.isArray(nextDraft.fields)) {
      nextDraft.fields = nextDraft.fields.map((field) => valueAsString(field)).join(',');
    }
    if (nextDraft.due_date) {
      nextDraft.due_date = valueAsString(nextDraft.due_date).slice(0, 10);
    }
    const pageNameSlug = toSlug(valueAsString(nextDraft.page_name));
    const existingSlug = toSlug(valueAsString(nextDraft.url_slug));
    const slugManuallyEdited =
      assetType === 'landing' ? existingSlug.length > 0 && existingSlug !== pageNameSlug : false;
    setInlineEdit({ assetType, assetId: valueAsNumber(item.id), draft: nextDraft, slugManuallyEdited });
  }

  function cancelInlineEdit() {
    setInlineEdit(null);
  }

  function updateInlineField(key: string, value: string) {
    setInlineEdit((prev) => {
      if (!prev) return null;

      if (prev.assetType === 'landing') {
        if (key === 'url_slug') {
          return {
            ...prev,
            slugManuallyEdited: true,
            draft: {
              ...prev.draft,
              url_slug: toSlug(value),
            },
          };
        }

        if (key === 'page_name') {
          const nextDraft: Record<string, unknown> = {
            ...prev.draft,
            page_name: value,
          };

          if (!prev.slugManuallyEdited) {
            nextDraft.url_slug = toSlug(value);
          }

          return {
            ...prev,
            draft: nextDraft,
          };
        }
      }

      return {
        ...prev,
        draft: {
          ...prev.draft,
          [key]: value,
        },
      };
    });
  }

  function resetInlineSlugToAuto() {
    setInlineEdit((prev) => {
      if (!prev || prev.assetType !== 'landing') return prev;
      const nextSlug = toSlug(valueAsString(prev.draft.page_name));
      return {
        ...prev,
        slugManuallyEdited: false,
        draft: {
          ...prev.draft,
          url_slug: nextSlug,
        },
      };
    });
  }

  async function saveInlineEdit() {
    if (!selectedCampaignId || !inlineEdit) return;

    const validationError = getInlineValidationError(inlineEdit.assetType, inlineEdit.draft);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError('');
    try {
      const draft = inlineEdit.draft;
      const payload: Record<string, unknown> = {
        campaignId: selectedCampaignId,
        assetType: inlineEdit.assetType,
        assetId: inlineEdit.assetId,
      };

      if (inlineEdit.assetType === 'email') {
        payload.template_name = valueAsString(draft.template_name);
        payload.subject = valueAsString(draft.subject);
        payload.body = valueAsString(draft.body);
        payload.status = valueAsString(draft.status) || 'Draft';
      } else if (inlineEdit.assetType === 'sms') {
        payload.template_name = valueAsString(draft.template_name);
        payload.message = valueAsString(draft.message);
        payload.status = valueAsString(draft.status) || 'Draft';
      } else if (inlineEdit.assetType === 'social') {
        payload.post_title = valueAsString(draft.post_title);
        payload.platform = valueAsString(draft.platform);
        payload.post_content = valueAsString(draft.post_content);
        payload.status = valueAsString(draft.status) || 'Draft';
      } else if (inlineEdit.assetType === 'landing') {
        payload.page_name = valueAsString(draft.page_name);
        payload.url_slug = valueAsString(draft.url_slug);
        payload.headline = valueAsString(draft.headline);
        payload.description = valueAsString(draft.description);
        payload.cta = valueAsString(draft.cta);
      } else if (inlineEdit.assetType === 'form') {
        payload.form_name = valueAsString(draft.form_name);
        payload.fields = valueAsString(draft.fields)
          .split(',')
          .map((field) => field.trim())
          .filter(Boolean);
        payload.submissions = valueAsNumber(draft.submissions);
        payload.conversion_rate = valueAsNumber(draft.conversion_rate);
      } else {
        payload.task_name = valueAsString(draft.task_name);
        payload.assigned_to = valueAsString(draft.assigned_to) || null;
        payload.due_date = valueAsString(draft.due_date) || null;
        payload.status = valueAsString(draft.status) || 'Pending';
      }

      const res = await fetch('/api/marketing/campaign-assets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error ?? 'Inline asset update failed');
      }

      await loadCampaignDetails(selectedCampaignId);
      await loadCampaigns();
      setInlineEdit(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Inline asset update failed');
    } finally {
      setSaving(false);
    }
  }

  function applyAssetToForm(assetType: AssetType, asset: Record<string, unknown>) {
    const form = {
      ...DEFAULT_ASSET_FORM,
      assetType,
      template_name: valueAsString(asset.template_name),
      subject: valueAsString(asset.subject),
      body: valueAsString(asset.body),
      message: valueAsString(asset.message),
      post_title: valueAsString(asset.post_title),
      platform: valueAsString(asset.platform) || 'LinkedIn',
      post_content: valueAsString(asset.post_content),
      page_name: valueAsString(asset.page_name),
      url_slug: valueAsString(asset.url_slug),
      headline: valueAsString(asset.headline),
      description: valueAsString(asset.description),
      cta: valueAsString(asset.cta),
      form_name: valueAsString(asset.form_name),
      fields_csv: Array.isArray(asset.fields) ? (asset.fields as unknown[]).map((f) => valueAsString(f)).join(',') : DEFAULT_ASSET_FORM.fields_csv,
      task_name: valueAsString(asset.task_name),
      assigned_to: valueAsString(asset.assigned_to),
      due_date: valueAsString(asset.due_date).slice(0, 10),
      status: valueAsString(asset.status) || 'Draft',
    };

    setAssetForm(form);
    setEditingAsset({ assetType, assetId: valueAsNumber(asset.id) });
  }

  async function saveAsset() {
    if (!selectedCampaignId) {
      setError('Select a campaign first.');
      return;
    }

    const payload: Record<string, unknown> = {
      campaignId: selectedCampaignId,
      assetType: assetForm.assetType,
      status: assetForm.status,
    };

    if (editingAsset) {
      payload.assetId = editingAsset.assetId;
    }

    if (assetForm.assetType === 'email') {
      payload.template_name = assetForm.template_name;
      payload.subject = assetForm.subject;
      payload.body = assetForm.body;
    } else if (assetForm.assetType === 'sms') {
      payload.template_name = assetForm.template_name;
      payload.message = assetForm.message;
    } else if (assetForm.assetType === 'social') {
      payload.post_title = assetForm.post_title;
      payload.platform = assetForm.platform;
      payload.post_content = assetForm.post_content;
    } else if (assetForm.assetType === 'landing') {
      payload.page_name = assetForm.page_name;
      payload.url_slug = assetForm.url_slug;
      payload.headline = assetForm.headline;
      payload.description = assetForm.description;
      payload.cta = assetForm.cta;
    } else if (assetForm.assetType === 'form') {
      payload.form_name = assetForm.form_name;
      payload.fields = assetForm.fields_csv.split(',').map((field) => field.trim()).filter(Boolean);
    } else {
      payload.task_name = assetForm.task_name;
      payload.assigned_to = assetForm.assigned_to || null;
      payload.due_date = assetForm.due_date || null;
      payload.status = assetForm.status;
    }

    setSaving(true);
    setError('');
    try {
      const method = editingAsset ? 'PATCH' : 'POST';
      const res = await fetch('/api/marketing/campaign-assets', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error ?? `Asset ${editingAsset ? 'update' : 'creation'} failed`);
      }

      await loadCampaignDetails(selectedCampaignId);
      await loadCampaigns();
      resetAssetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Asset save failed');
    } finally {
      setSaving(false);
    }
  }

  async function deleteAsset(assetType: AssetType, assetId: number) {
    if (!selectedCampaignId) return;
    if (!confirm('Delete this asset?')) return;

    setSaving(true);
    setError('');
    try {
      const query = new URLSearchParams({
        campaignId: String(selectedCampaignId),
        assetType,
        assetId: String(assetId),
      });

      const res = await fetch(`/api/marketing/campaign-assets?${query.toString()}`, { method: 'DELETE' });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error ?? 'Asset delete failed');
      }

      await loadCampaignDetails(selectedCampaignId);
      await loadCampaigns();
      if (editingAsset?.assetId === assetId && editingAsset.assetType === assetType) {
        resetAssetForm();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Asset delete failed');
    } finally {
      setSaving(false);
    }
  }

  async function generateAssetWithAi() {
    if (!selectedCampaign) {
      setError('Select a campaign first.');
      return;
    }

    if (assetForm.assetType === 'form') {
      setError('AI generation is available for email, sms, social, landing, and task assets.');
      return;
    }

    setGeneratingAi(true);
    setError('');
    try {
      const res = await fetch('/api/marketing/ai-campaign-generator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaign_name: selectedCampaign.campaign_name,
          goal: aiForm.goal,
          audience: aiForm.audience,
          duration: Number(aiForm.duration) || 30,
          budget: Number(aiForm.budget) || 5000,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error ?? 'AI generation failed');
      }

      const data = (await res.json()) as {
        generated?: {
          email_sequence?: Array<Record<string, unknown>>;
          sms_messages?: Array<Record<string, unknown>>;
          linkedin_posts?: Array<Record<string, unknown>>;
          landing_page_content?: Record<string, unknown>;
          tasks?: Array<Record<string, unknown>>;
        };
      };

      const generated = data.generated;
      if (!generated) throw new Error('AI returned no content');

      if (assetForm.assetType === 'email') {
        const first = generated.email_sequence?.[0];
        if (!first) throw new Error('No email content generated');
        setAssetForm((prev) => ({
          ...prev,
          template_name: valueAsString(first.template_name),
          subject: valueAsString(first.subject),
          body: valueAsString(first.body),
          status: valueAsString(first.status) || 'Draft',
        }));
      } else if (assetForm.assetType === 'sms') {
        const first = generated.sms_messages?.[0];
        if (!first) throw new Error('No SMS content generated');
        setAssetForm((prev) => ({
          ...prev,
          template_name: valueAsString(first.template_name),
          message: valueAsString(first.message),
          status: valueAsString(first.status) || 'Draft',
        }));
      } else if (assetForm.assetType === 'social') {
        const first = generated.linkedin_posts?.[0];
        if (!first) throw new Error('No social content generated');
        setAssetForm((prev) => ({
          ...prev,
          post_title: valueAsString(first.post_title),
          platform: valueAsString(first.platform) || 'LinkedIn',
          post_content: valueAsString(first.post_content),
          status: valueAsString(first.status) || 'Draft',
        }));
      } else if (assetForm.assetType === 'landing') {
        const page = generated.landing_page_content;
        if (!page) throw new Error('No landing page content generated');
        setAssetForm((prev) => ({
          ...prev,
          page_name: valueAsString(page.page_name),
          url_slug: valueAsString(page.url_slug),
          headline: valueAsString(page.headline),
          description: valueAsString(page.description),
          cta: valueAsString(page.cta),
        }));
      } else if (assetForm.assetType === 'task') {
        const first = generated.tasks?.[0];
        if (!first) throw new Error('No task content generated');
        setAssetForm((prev) => ({
          ...prev,
          task_name: valueAsString(first.task_name),
          assigned_to: valueAsString(first.assigned_to),
          due_date: valueAsString(first.due_date).slice(0, 10),
          status: valueAsString(first.status) || 'Pending',
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI generation failed');
    } finally {
      setGeneratingAi(false);
    }
  }

  function renderAssetTable(
    title: string,
    assetType: AssetType,
    items: Array<Record<string, unknown>>,
    cols: Array<{ key: string; label: string }>
  ) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-slate-200 mb-3">{title}</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-800">
                {cols.map((col) => (
                  <th key={col.key} className="py-2 pr-3">{col.label}</th>
                ))}
                <th className="py-2 pr-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr>
                  <td colSpan={cols.length + 1} className="py-4 text-center text-slate-500">No items yet.</td>
                </tr>
              )}
              {items.map((item) => (
                <tr key={`${assetType}-${valueAsNumber(item.id)}`} className="border-b border-slate-800/60 text-slate-300">
                  {cols.map((col) => (
                    <td key={`${assetType}-${valueAsNumber(item.id)}-${col.key}`} className="py-2 pr-3">
                      {inlineEdit && inlineEdit.assetType === assetType && inlineEdit.assetId === valueAsNumber(item.id) ? (
                        (() => {
                          const rawValue = draftString(inlineEdit.draft, col.key);
                          const missingRequired = isRequiredInlineField(assetType, col.key) && rawValue.trim().length === 0;
                          const inputClass = `w-full bg-slate-800 border rounded px-2 py-1 text-xs text-slate-100 ${missingRequired ? 'border-rose-600' : 'border-slate-700'}`;
                          if (isTextareaKey(col.key)) {
                            return (
                              <div>
                                <textarea
                                  value={rawValue}
                                  onChange={(e) => updateInlineField(col.key, e.target.value)}
                                  rows={2}
                                  className={inputClass}
                                />
                                {missingRequired && <p className="mt-1 text-[11px] text-rose-300">This field is required.</p>}
                              </div>
                            );
                          }
                          return (
                            <div>
                              <input
                                type={isDateKey(col.key) ? 'date' : isNumericKey(col.key) ? 'number' : 'text'}
                                value={isDateKey(col.key) ? rawValue.slice(0, 10) : rawValue}
                                onChange={(e) => updateInlineField(col.key, e.target.value)}
                                className={inputClass}
                              />
                              {missingRequired && <p className="mt-1 text-[11px] text-rose-300">This field is required.</p>}
                              {assetType === 'landing' && col.key === 'url_slug' && (
                                <div className="mt-1 flex items-center justify-between gap-2">
                                  <p className="text-[11px] text-slate-400">Slug auto-syncs from page name until you edit slug manually.</p>
                                  {inlineEdit.slugManuallyEdited && (
                                    <button
                                      type="button"
                                      onClick={resetInlineSlugToAuto}
                                      className="text-[11px] text-blue-300 hover:text-blue-200 underline"
                                    >
                                      Reset to Auto
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })()
                      ) : (
                        col.key === 'fields' && Array.isArray(item.fields)
                          ? item.fields.map((field) => valueAsString(field)).join(', ') || '-'
                          : valueAsString(item[col.key]) || '-'
                      )}
                    </td>
                  ))}
                  <td className="py-2 pr-3 text-right">
                    <div className="inline-flex gap-2">
                      {inlineEdit && inlineEdit.assetType === assetType && inlineEdit.assetId === valueAsNumber(item.id) ? (
                        <>
                          <button
                            onClick={saveInlineEdit}
                            disabled={saving || !!inlineValidationError}
                            className="px-2 py-1 bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-700 text-white rounded"
                          >
                            Save Row
                          </button>
                          <button
                            onClick={cancelInlineEdit}
                            disabled={saving}
                            className="px-2 py-1 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-700 text-white rounded"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => startInlineEdit(assetType, item)}
                            className="px-2 py-1 bg-emerald-700 hover:bg-emerald-600 text-white rounded"
                          >
                            Inline Edit
                          </button>
                          <button
                            onClick={() => applyAssetToForm(assetType, item)}
                            className="px-2 py-1 bg-blue-700 hover:bg-blue-600 text-white rounded"
                          >
                            Form Edit
                          </button>
                          <button
                            onClick={() => deleteAsset(assetType, valueAsNumber(item.id))}
                            className="px-2 py-1 bg-rose-700 hover:bg-rose-600 text-white rounded"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                    {inlineEdit && inlineEdit.assetType === assetType && inlineEdit.assetId === valueAsNumber(item.id) && inlineValidationError && (
                      <p className="mt-1 text-[11px] text-rose-300">{inlineValidationError}</p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  function filterSocialPosts(rows: Array<Record<string, unknown>>, group: 'linkedin' | 'youtube' | 'blog' | 'social') {
    return rows.filter((item) => {
      const platform = valueAsString(item.platform).toLowerCase().trim();
      if (group === 'linkedin') return platform === 'linkedin';
      if (group === 'youtube') return platform === 'youtube';
      if (group === 'blog') return platform === 'blog';
      return platform !== 'linkedin' && platform !== 'youtube' && platform !== 'blog';
    });
  }

  const detailSocialPosts = details?.social_posts ?? [];
  const linkedinPosts = filterSocialPosts(detailSocialPosts, 'linkedin');
  const blogPosts = filterSocialPosts(detailSocialPosts, 'blog');
  const socialMediaPosts = filterSocialPosts(detailSocialPosts, 'social');
  const youtubePosts = filterSocialPosts(detailSocialPosts, 'youtube');

  const totalFormSubmissions = (details?.forms ?? []).reduce((sum, form) => sum + valueAsNumber(form.submissions), 0);
  const totalTaskCount = (details?.tasks ?? []).length;
  const completedTaskCount = (details?.tasks ?? []).filter((task) => valueAsString(task.status).toLowerCase() === 'completed').length;
  const publishedSocialCount = detailSocialPosts.filter((post) => valueAsString(post.status).toLowerCase() === 'published').length;
  const contentAssetCount =
    (details?.email_templates ?? []).length +
    (details?.sms_templates ?? []).length +
    youtubePosts.length +
    (details?.landing_pages ?? []).length +
    (details?.forms ?? []).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Marketing Plan</h1>
        <p className="text-sm text-slate-400 mt-1">Manage campaign overview, channel calendars, blog-led repurposing, tasks, and analytics in one place.</p>
      </div>

      {error && <div className="rounded-lg border border-rose-700 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">{error}</div>}

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-200">Create Campaign</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          <input value={campaignForm.campaign_name} onChange={(e) => setCampaignForm((p) => ({ ...p, campaign_name: e.target.value }))} placeholder="Campaign Name" className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
          <input value={campaignForm.campaign_type} onChange={(e) => setCampaignForm((p) => ({ ...p, campaign_type: e.target.value }))} placeholder="Campaign Type" className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
          <input value={campaignForm.stage} onChange={(e) => setCampaignForm((p) => ({ ...p, stage: e.target.value }))} placeholder="Stage" className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
          <input value={campaignForm.owner_name} onChange={(e) => setCampaignForm((p) => ({ ...p, owner_name: e.target.value }))} placeholder="Owner" className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
          <textarea value={campaignForm.description} onChange={(e) => setCampaignForm((p) => ({ ...p, description: e.target.value }))} rows={2} placeholder="Description" className="md:col-span-2 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
          <textarea value={campaignForm.objective} onChange={(e) => setCampaignForm((p) => ({ ...p, objective: e.target.value }))} rows={2} placeholder="Objective" className="md:col-span-2 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
          <input type="date" value={campaignForm.start_date} onChange={(e) => setCampaignForm((p) => ({ ...p, start_date: e.target.value }))} className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
          <input type="date" value={campaignForm.end_date} onChange={(e) => setCampaignForm((p) => ({ ...p, end_date: e.target.value }))} className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
        </div>
        <div className="flex items-center gap-3">
          <button onClick={createCampaign} disabled={saving} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-white text-sm rounded-lg">{saving ? 'Saving...' : 'Create Campaign'}</button>
          <button onClick={loadCampaigns} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-100 text-sm rounded-lg">Refresh Campaigns</button>
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-200 mb-3">Campaign Overview</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-800">
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Stage</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Owner</th>
              </tr>
            </thead>
            <tbody>
              {!loading && campaigns.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-slate-500">No campaigns found.</td>
                </tr>
              )}
              {campaigns.map((campaign) => (
                <tr
                  key={campaign.id}
                  onClick={() => setSelectedCampaignId(campaign.id)}
                  className={`border-b border-slate-800/60 cursor-pointer ${selectedCampaignId === campaign.id ? 'bg-slate-800/40 text-slate-100' : 'text-slate-300'}`}
                >
                  <td className="py-2 pr-3">{campaign.campaign_name}</td>
                  <td className="py-2 pr-3">{campaign.campaign_type || '-'}</td>
                  <td className="py-2 pr-3">{campaign.stage || '-'}</td>
                  <td className="py-2 pr-3">{campaign.status || '-'}</td>
                  <td className="py-2 pr-3">{campaign.owner_name || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-200">{editingAsset ? `Edit ${editingAsset.assetType} Asset #${editingAsset.assetId}` : 'Create Asset'}</h2>
        <p className="text-xs text-slate-400">Selected campaign: {selectedCampaign?.campaign_name ?? 'None'}</p>

        <div className="rounded-lg border border-slate-700 bg-slate-800/60 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-200">AI Content Assistant</h3>
            <button
              onClick={generateAssetWithAi}
              disabled={generatingAi || !selectedCampaignId}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white text-xs rounded-lg"
            >
              {generatingAi ? 'Generating...' : `Generate ${assetForm.assetType} with AI`}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <input
              value={aiForm.goal}
              onChange={(e) => setAiForm((p) => ({ ...p, goal: e.target.value }))}
              placeholder="Goal"
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100"
            />
            <input
              value={aiForm.audience}
              onChange={(e) => setAiForm((p) => ({ ...p, audience: e.target.value }))}
              placeholder="Audience"
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="number"
              min={1}
              value={aiForm.duration}
              onChange={(e) => setAiForm((p) => ({ ...p, duration: e.target.value }))}
              placeholder="Duration Days"
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="number"
              min={1}
              value={aiForm.budget}
              onChange={(e) => setAiForm((p) => ({ ...p, budget: e.target.value }))}
              placeholder="Budget"
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100"
            />
          </div>
          <p className="text-[11px] text-slate-400">Generate fills the current asset form. Review and click {editingAsset ? 'Update Asset' : 'Create Asset'} to save.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <select value={assetForm.assetType} onChange={(e) => setAssetForm((p) => ({ ...p, assetType: e.target.value as AssetType }))} className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100">
            <option value="email">email</option>
            <option value="sms">sms</option>
            <option value="social">social</option>
            <option value="landing">landing</option>
            <option value="form">form</option>
            <option value="task">task</option>
          </select>
          <input value={assetForm.template_name} onChange={(e) => setAssetForm((p) => ({ ...p, template_name: e.target.value }))} placeholder="Template/Asset Name" className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />

          {assetForm.assetType === 'email' && (
            <>
              <input value={assetForm.subject} onChange={(e) => setAssetForm((p) => ({ ...p, subject: e.target.value }))} placeholder="Subject" className="md:col-span-2 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
              <textarea value={assetForm.body} onChange={(e) => setAssetForm((p) => ({ ...p, body: e.target.value }))} rows={3} placeholder="Email body" className="md:col-span-2 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
            </>
          )}

          {assetForm.assetType === 'sms' && (
            <textarea value={assetForm.message} onChange={(e) => setAssetForm((p) => ({ ...p, message: e.target.value }))} rows={3} placeholder="SMS message" className="md:col-span-2 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
          )}

          {assetForm.assetType === 'social' && (
            <>
              <input value={assetForm.post_title} onChange={(e) => setAssetForm((p) => ({ ...p, post_title: e.target.value }))} placeholder="Post title" className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
              <input value={assetForm.platform} onChange={(e) => setAssetForm((p) => ({ ...p, platform: e.target.value }))} placeholder="Platform" className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
              <textarea value={assetForm.post_content} onChange={(e) => setAssetForm((p) => ({ ...p, post_content: e.target.value }))} rows={3} placeholder="Post content" className="md:col-span-2 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
            </>
          )}

          {assetForm.assetType === 'landing' && (
            <>
              <input value={assetForm.page_name} onChange={(e) => setAssetForm((p) => ({ ...p, page_name: e.target.value }))} placeholder="Page name" className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
              <input value={assetForm.url_slug} onChange={(e) => setAssetForm((p) => ({ ...p, url_slug: e.target.value }))} placeholder="URL slug" className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
              <input value={assetForm.headline} onChange={(e) => setAssetForm((p) => ({ ...p, headline: e.target.value }))} placeholder="Headline" className="md:col-span-2 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
            </>
          )}

          {assetForm.assetType === 'form' && (
            <>
              <input value={assetForm.form_name} onChange={(e) => setAssetForm((p) => ({ ...p, form_name: e.target.value }))} placeholder="Form name" className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
              <input value={assetForm.fields_csv} onChange={(e) => setAssetForm((p) => ({ ...p, fields_csv: e.target.value }))} placeholder="Fields comma separated" className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
            </>
          )}

          {assetForm.assetType === 'task' && (
            <>
              <input value={assetForm.task_name} onChange={(e) => setAssetForm((p) => ({ ...p, task_name: e.target.value }))} placeholder="Task name" className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
              <input value={assetForm.assigned_to} onChange={(e) => setAssetForm((p) => ({ ...p, assigned_to: e.target.value }))} placeholder="Assigned to" className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
              <input type="date" value={assetForm.due_date} onChange={(e) => setAssetForm((p) => ({ ...p, due_date: e.target.value }))} className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
              <input value={assetForm.status} onChange={(e) => setAssetForm((p) => ({ ...p, status: e.target.value }))} placeholder="Status" className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100" />
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button onClick={saveAsset} disabled={saving || !selectedCampaignId} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 text-white text-sm rounded-lg">{saving ? 'Saving...' : editingAsset ? 'Update Asset' : 'Create Asset'}</button>
          {editingAsset && (
            <button onClick={resetAssetForm} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-100 text-sm rounded-lg">Cancel Edit</button>
          )}
        </div>
      </section>

      {details && (
        <section className="space-y-4">
          {renderAssetTable('LinkedIn Calendar', 'social', linkedinPosts, [
            { key: 'post_title', label: 'Post' },
            { key: 'platform', label: 'Platform' },
            { key: 'post_content', label: 'Content' },
            { key: 'status', label: 'Status' },
          ])}

          {renderAssetTable('Social Media Campaign', 'social', socialMediaPosts, [
            { key: 'post_title', label: 'Post' },
            { key: 'platform', label: 'Platform' },
            { key: 'post_content', label: 'Content' },
            { key: 'status', label: 'Status' },
          ])}

          {renderAssetTable('Blog Content Calendar', 'social', blogPosts, [
            { key: 'post_title', label: 'Blog Title' },
            { key: 'post_content', label: 'Purpose & Notes' },
            { key: 'scheduled_date', label: 'Publish Date' },
            { key: 'status', label: 'Status' },
          ])}

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-slate-200 mb-3">Content Assets</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Total Assets</p>
                <p className="mt-1 text-xl font-semibold text-slate-100">{contentAssetCount}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Email Templates</p>
                <p className="mt-1 text-xl font-semibold text-slate-100">{(details.email_templates ?? []).length}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">YouTube Assets</p>
                <p className="mt-1 text-xl font-semibold text-slate-100">{youtubePosts.length}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Landing + Forms</p>
                <p className="mt-1 text-xl font-semibold text-slate-100">{(details.landing_pages ?? []).length + (details.forms ?? []).length}</p>
              </div>
            </div>
          </div>

          {renderAssetTable('YouTube Content Library', 'social', youtubePosts, [
            { key: 'post_title', label: 'Post' },
            { key: 'platform', label: 'Platform' },
            { key: 'post_content', label: 'Content' },
            { key: 'status', label: 'Status' },
          ])}

          {renderAssetTable('Email Templates', 'email', details.email_templates ?? [], [
            { key: 'template_name', label: 'Template' },
            { key: 'subject', label: 'Subject' },
            { key: 'body', label: 'Body' },
            { key: 'status', label: 'Status' },
          ])}

          {renderAssetTable('SMS Templates', 'sms', details.sms_templates ?? [], [
            { key: 'template_name', label: 'Template' },
            { key: 'message', label: 'Message' },
            { key: 'status', label: 'Status' },
          ])}

          {renderAssetTable('Landing Pages', 'landing', details.landing_pages ?? [], [
            { key: 'page_name', label: 'Page' },
            { key: 'url_slug', label: 'Slug' },
            { key: 'headline', label: 'Headline' },
          ])}

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-slate-200 mb-3">Lead Tracking</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Form Submissions</p>
                <p className="mt-1 text-xl font-semibold text-slate-100">{totalFormSubmissions}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Published Posts</p>
                <p className="mt-1 text-xl font-semibold text-slate-100">{publishedSocialCount}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Open Tasks</p>
                <p className="mt-1 text-xl font-semibold text-slate-100">{Math.max(totalTaskCount - completedTaskCount, 0)}</p>
              </div>
            </div>
          </div>

          {renderAssetTable('Forms', 'form', details.forms ?? [], [
            { key: 'form_name', label: 'Form' },
            { key: 'fields', label: 'Fields' },
            { key: 'submissions', label: 'Submissions' },
            { key: 'conversion_rate', label: 'Conversion %' },
          ])}

          {renderAssetTable('Tasks', 'task', details.tasks ?? [], [
            { key: 'task_name', label: 'Task' },
            { key: 'assigned_to', label: 'Assigned To' },
            { key: 'due_date', label: 'Due Date' },
            { key: 'status', label: 'Status' },
          ])}

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-slate-200 mb-3">Campaign Analytics</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Total Posts</p>
                <p className="mt-1 text-xl font-semibold text-slate-100">{detailSocialPosts.length}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Blog Pillars</p>
                <p className="mt-1 text-xl font-semibold text-slate-100">{blogPosts.length}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Tasks Completed</p>
                <p className="mt-1 text-xl font-semibold text-slate-100">{completedTaskCount}/{totalTaskCount}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500">Completion Rate</p>
                <p className="mt-1 text-xl font-semibold text-slate-100">{totalTaskCount ? Math.round((completedTaskCount / totalTaskCount) * 100) : 0}%</p>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
