import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { randomUUID } from 'crypto';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { queryAll, queryOne, runStatement } from '@/lib/db-client';
import {
  CAMPAIGN_STAGES,
  CAMPAIGN_TYPES,
  ensureCampaignAnalyticsRow,
  ensureCampaignModuleTables,
  getCampaignTimeline,
  recordCampaignActivity,
} from '@/lib/marketing-campaign-module';

type CampaignType = 'linkedin' | 'email' | 'sms' | 'multi-channel';
type CampaignStatus = 'draft' | 'active' | 'paused' | 'completed';
type DbCampaignChannel = 'EMAIL' | 'SMS' | 'SOCIAL' | 'WEB';
type DbCampaignStatus = 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'PAUSED' | 'COMPLETED';

type CampaignStage = (typeof CAMPAIGN_STAGES)[number];
type CampaignModuleType = (typeof CAMPAIGN_TYPES)[number];

type MarketingCampaignRow = {
  id: number;
  campaign_name: string;
  campaign_type: string | null;
  description: string | null;
  objective: string | null;
  type: CampaignType;
  start_date: string | null;
  end_date: string | null;
  status: CampaignStatus;
  stage: CampaignStage;
  owner_user_id: number | null;
  owner_name: string | null;
  owner: string | null;
  budget: number | null;
  target_audience: string | null;
  primary_cta: string | null;
  landing_page_url: string | null;
  expected_leads: number;
  expected_revenue: number;
  actual_leads: number;
  actual_revenue: number;
  tags: string[];
  leads_generated: number;
  open_rate: number;
  click_rate: number;
  conversion_rate: number;
  email_templates_count: number;
  sms_templates_count: number;
  social_posts_count: number;
  landing_pages_count: number;
  forms_count: number;
  tasks_count: number;
  created_at: string;
  updated_at: string;
};

const ALLOWED_TYPES: CampaignType[] = ['linkedin', 'email', 'sms', 'multi-channel'];
const ALLOWED_STATUS: CampaignStatus[] = ['draft', 'active', 'paused', 'completed'];

function toStage(value: unknown): CampaignStage {
  const text = String(value ?? '').trim();
  return CAMPAIGN_STAGES.includes(text as CampaignStage) ? (text as CampaignStage) : 'Draft';
}

function toCampaignModuleType(value: unknown): CampaignModuleType {
  const text = String(value ?? '').trim();
  return CAMPAIGN_TYPES.includes(text as CampaignModuleType) ? (text as CampaignModuleType) : 'Other';
}

function parseTags(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((v): v is string => typeof v === 'string').map((v) => v.trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

function toDbChannel(value: CampaignType): DbCampaignChannel {
  switch (value) {
    case 'email':
      return 'EMAIL';
    case 'sms':
      return 'SMS';
    case 'linkedin':
      return 'SOCIAL';
    case 'multi-channel':
    default:
      return 'WEB';
  }
}

function fromDbChannel(value: string): CampaignType {
  switch (String(value).toUpperCase()) {
    case 'EMAIL':
      return 'email';
    case 'SMS':
      return 'sms';
    case 'SOCIAL':
      return 'linkedin';
    case 'WEB':
    default:
      return 'multi-channel';
  }
}

function toDbStatus(value: CampaignStatus): DbCampaignStatus {
  switch (value) {
    case 'active':
      return 'ACTIVE';
    case 'paused':
      return 'PAUSED';
    case 'completed':
      return 'COMPLETED';
    case 'draft':
    default:
      return 'DRAFT';
  }
}

function fromDbStatus(value: string): CampaignStatus {
  switch (String(value).toUpperCase()) {
    case 'ACTIVE':
      return 'active';
    case 'PAUSED':
      return 'paused';
    case 'COMPLETED':
      return 'completed';
    case 'SCHEDULED':
    case 'DRAFT':
    default:
      return 'draft';
  }
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  await ensureCampaignModuleTables();

  const { searchParams } = new URL(req.url);
  const idParam = searchParams.get('id');
  const id = Number(idParam);
  const status = searchParams.get('status');
  const type = searchParams.get('type');
  const search = searchParams.get('search');

  if (idParam && Number.isFinite(id) && id > 0) {
    const campaign = await queryOne<MarketingCampaignRow & { type: string; status: string }>(
      `
      SELECT
        mc.id,
        mc.name AS campaign_name,
        mc.campaign_type,
        mc.description,
        mc.objective,
        mc.channel AS type,
        mc."startDate" AS start_date,
        mc."endDate" AS end_date,
        mc.status,
        mc.stage,
        NULL::bigint AS owner_user_id,
        mc.owner_name,
        mc.owner,
        mc.budget,
        mc.target_audience,
        mc.primary_cta,
        mc.landing_page_url,
        COALESCE(mc.expected_leads, 0) AS expected_leads,
        COALESCE(mc.expected_revenue, 0) AS expected_revenue,
        COALESCE(mc.actual_leads, 0) AS actual_leads,
        COALESCE(mc.actual_revenue, 0) AS actual_revenue,
        COALESCE(mc.tags, ARRAY[]::text[]) AS tags,
        COALESCE(ma.leads, 0) AS leads_generated,
        CASE WHEN ma.email_opens > 0 THEN ROUND((ma.email_opens::numeric / GREATEST(ma.leads, 1)) * 100, 2) ELSE 0 END AS open_rate,
        CASE WHEN ma.email_clicks > 0 THEN ROUND((ma.email_clicks::numeric / GREATEST(ma.email_opens, 1)) * 100, 2) ELSE 0 END AS click_rate,
        COALESCE(ma.conversion_rate, 0) AS conversion_rate,
        (SELECT COUNT(*) FROM marketing_email_templates met WHERE met.campaign_id = mc.id) AS email_templates_count,
        (SELECT COUNT(*) FROM marketing_sms_templates mst WHERE mst.campaign_id = mc.id) AS sms_templates_count,
        (SELECT COUNT(*) FROM marketing_social_posts msp WHERE msp.campaign_id = mc.id) AS social_posts_count,
        (SELECT COUNT(*) FROM marketing_landing_pages mlp WHERE mlp.campaign_id = mc.id) AS landing_pages_count,
        (SELECT COUNT(*) FROM marketing_forms mf WHERE mf.campaign_id = mc.id) AS forms_count,
        (SELECT COUNT(*) FROM marketing_campaign_tasks mct WHERE mct.campaign_id = mc.id) AS tasks_count,
        mc."createdAt" AS created_at,
        mc."updatedAt" AS updated_at
      FROM marketing_campaigns mc
      LEFT JOIN marketing_campaign_analytics ma ON ma.campaign_id = mc.id
      WHERE mc.id = ?
    `,
      [id]
    );

    if (!campaign) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    await ensureCampaignAnalyticsRow(id);

    const [emailTemplates, smsTemplates, socialPosts, landingPages, forms, tasks, analytics, timeline] = await Promise.all([
      queryAll(
        `SELECT id, campaign_id, template_name, subject, body, status, scheduled_date, sent_date, open_rate, click_rate, created_at, updated_at
         FROM marketing_email_templates
         WHERE campaign_id = ?
         ORDER BY created_at DESC`,
        [id]
      ),
      queryAll(
        `SELECT id, campaign_id, template_name, message, status, scheduled_date, sent_count, delivery_rate, created_at, updated_at
         FROM marketing_sms_templates
         WHERE campaign_id = ?
         ORDER BY created_at DESC`,
        [id]
      ),
      queryAll(
        `SELECT id, campaign_id, post_title, platform, post_content, status, scheduled_date, published_date, engagement, created_at, updated_at
         FROM marketing_social_posts
         WHERE campaign_id = ?
         ORDER BY created_at DESC`,
        [id]
      ),
      queryAll(
        `SELECT id, campaign_id, page_name, url_slug, headline, description, cta, visits, conversions, conversion_rate, "createdAt" AS created_at, "updatedAt" AS updated_at
         FROM marketing_landing_pages
         WHERE campaign_id = ?
         ORDER BY "createdAt" DESC`,
        [id]
      ),
      queryAll(
        `SELECT id, campaign_id, form_name, fields, submissions, conversion_rate, "createdAt" AS created_at, "updatedAt" AS updated_at
         FROM marketing_forms
         WHERE campaign_id = ?
         ORDER BY "createdAt" DESC`,
        [id]
      ),
      queryAll(
        `SELECT id, campaign_id, task_name, assigned_to, due_date, status, created_at, updated_at
         FROM marketing_campaign_tasks
         WHERE campaign_id = ?
         ORDER BY created_at DESC`,
        [id]
      ),
      queryOne(
        `SELECT id, campaign_id, leads, opportunities, revenue, email_opens, email_clicks, landing_page_visits, demo_requests, conversion_rate, cost_per_lead, roi, created_at, updated_at
         FROM marketing_campaign_analytics
         WHERE campaign_id = ?`,
        [id]
      ),
      getCampaignTimeline(id),
    ]);

    return NextResponse.json({
      ...campaign,
      type: fromDbChannel(campaign.type),
      status: fromDbStatus(campaign.status),
      stage: toStage(campaign.stage),
      campaign_type: toCampaignModuleType(campaign.campaign_type),
      tags: parseTags(campaign.tags),
      email_templates: emailTemplates,
      sms_templates: smsTemplates,
      social_posts: socialPosts,
      landing_pages: landingPages,
      forms,
      tasks,
      analytics,
      timeline,
    });
  }

  let sql = `
    SELECT
      mc.id,
      mc.name AS campaign_name,
      mc.campaign_type,
      mc.description,
      mc.objective,
      mc.channel AS type,
      mc."startDate" AS start_date,
      mc."endDate" AS end_date,
      mc.status,
      mc.stage,
      NULL::bigint AS owner_user_id,
      mc.owner_name,
      mc.owner,
      CAST(COALESCE(mc.budget, 0) AS numeric) AS budget,
      CAST(mc.target_audience AS text) AS target_audience,
      mc.primary_cta,
      mc.landing_page_url,
      COALESCE(mc.expected_leads, 0) AS expected_leads,
      COALESCE(mc.expected_revenue, 0) AS expected_revenue,
      COALESCE(mc.actual_leads, 0) AS actual_leads,
      COALESCE(mc.actual_revenue, 0) AS actual_revenue,
      COALESCE(mc.tags, ARRAY[]::text[]) AS tags,
      COALESCE(ma.leads, 0)::int AS leads_generated,
      CASE WHEN ma.email_opens > 0 THEN ROUND((ma.email_opens::numeric / GREATEST(ma.leads, 1)) * 100, 2) ELSE 0::numeric END AS open_rate,
      CASE WHEN ma.email_clicks > 0 THEN ROUND((ma.email_clicks::numeric / GREATEST(ma.email_opens, 1)) * 100, 2) ELSE 0::numeric END AS click_rate,
      COALESCE(ma.conversion_rate, 0)::numeric AS conversion_rate,
      (SELECT COUNT(*) FROM marketing_email_templates met WHERE met.campaign_id = mc.id) AS email_templates_count,
      (SELECT COUNT(*) FROM marketing_sms_templates mst WHERE mst.campaign_id = mc.id) AS sms_templates_count,
      (SELECT COUNT(*) FROM marketing_social_posts msp WHERE msp.campaign_id = mc.id) AS social_posts_count,
      (SELECT COUNT(*) FROM marketing_landing_pages mlp WHERE mlp.campaign_id = mc.id) AS landing_pages_count,
      (SELECT COUNT(*) FROM marketing_forms mf WHERE mf.campaign_id = mc.id) AS forms_count,
      (SELECT COUNT(*) FROM marketing_campaign_tasks mct WHERE mct.campaign_id = mc.id) AS tasks_count,
      mc."createdAt" AS created_at,
      mc."updatedAt" AS updated_at
    FROM marketing_campaigns mc
    LEFT JOIN marketing_campaign_analytics ma ON ma.campaign_id = mc.id
    WHERE 1 = 1
  `;
  const params: Array<string | number> = [];

  if (status && ALLOWED_STATUS.includes(status as CampaignStatus)) {
    sql += ' AND mc.status = ?';
    params.push(toDbStatus(status as CampaignStatus));
  }
  if (type && ALLOWED_TYPES.includes(type as CampaignType)) {
    sql += ' AND mc.channel = ?';
    params.push(toDbChannel(type as CampaignType));
  }
  if (search?.trim()) {
    const q = `%${search.trim()}%`;
    sql += ' AND mc.name LIKE ?';
    params.push(q);
  }

  sql += ' ORDER BY mc."createdAt" DESC';
  const rows = await queryAll(sql, params) as Array<MarketingCampaignRow & { type: string; status: string }>;
  return NextResponse.json(
    rows.map((row) => ({
      ...row,
      type: fromDbChannel(row.type),
      status: fromDbStatus(row.status),
      stage: toStage(row.stage),
      campaign_type: toCampaignModuleType(row.campaign_type),
      tags: parseTags(row.tags),
    }))
  );
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  await ensureCampaignModuleTables();

  const body = (await req.json()) as Partial<MarketingCampaignRow>;
  const campaignName = body.campaign_name?.trim();
  if (!campaignName) {
    return NextResponse.json({ error: 'campaign_name is required' }, { status: 400 });
  }

  const type = ALLOWED_TYPES.includes(body.type as CampaignType)
    ? (body.type as CampaignType)
    : 'multi-channel';

  const status = ALLOWED_STATUS.includes(body.status as CampaignStatus)
    ? (body.status as CampaignStatus)
    : 'draft';

  const stage = toStage(body.stage);
  const campaignType = toCampaignModuleType(body.campaign_type);
  const tags = parseTags(body.tags);
  const tagsCsv = tags.join(',');

  const uuid = randomUUID();
  const legacyId = uuid;

  const result = await runStatement(`
    INSERT INTO marketing_campaigns
      (id_text_legacy, uuid, name, campaign_type, description, objective, channel, "startDate", "endDate", status, stage, owner_name, owner, budget, target_audience, primary_cta, landing_page_url, expected_leads, expected_revenue, actual_leads, actual_revenue, tags, "createdAt", "updatedAt")
    VALUES
      (@id_text_legacy, @uuid, @name, @campaign_type, @description, @objective, @channel, @startDate, @endDate, @status, @stage, @owner_name, @owner, @budget, @target_audience, @primary_cta, @landing_page_url, @expected_leads, @expected_revenue, @actual_leads, @actual_revenue, CASE WHEN @tags_csv = '' THEN ARRAY[]::text[] ELSE string_to_array(@tags_csv, ',') END, NOW(), NOW())
  `, {
    id_text_legacy: legacyId,
    uuid,
    name: campaignName,
    campaign_type: campaignType,
    description: body.description?.trim() || null,
    objective: body.objective?.trim() || null,
    channel: toDbChannel(type),
    startDate: body.start_date ?? null,
    endDate: body.end_date ?? null,
    status: toDbStatus(status),
    stage,
    owner_name: body.owner_name?.trim() || null,
    owner: body.owner?.trim() || null,
    budget: body.budget ?? null,
    target_audience: body.target_audience?.trim() || null,
    primary_cta: body.primary_cta?.trim() || null,
    landing_page_url: body.landing_page_url?.trim() || null,
    expected_leads: body.expected_leads ?? 0,
    expected_revenue: body.expected_revenue ?? 0,
    actual_leads: body.actual_leads ?? 0,
    actual_revenue: body.actual_revenue ?? 0,
    tags_csv: tagsCsv,
  });

  const newCampaignId = Number(result.lastInsertId);
  await ensureCampaignAnalyticsRow(newCampaignId);
  await recordCampaignActivity(newCampaignId, 'Created', `Campaign ${campaignName} was created.`);

  const inserted = await queryOne<MarketingCampaignRow & { type: string; status: string }>(`
    SELECT
      mc.id,
      mc.name AS campaign_name,
      mc.campaign_type,
      mc.description,
      mc.objective,
      mc.channel AS type,
      mc."startDate" AS start_date,
      mc."endDate" AS end_date,
      mc.status,
      mc.stage,
      NULL::bigint AS owner_user_id,
      mc.owner_name,
      mc.owner,
      CAST(COALESCE(mc.budget, 0) AS numeric) AS budget,
      CAST(mc.target_audience AS text) AS target_audience,
      mc.primary_cta,
      mc.landing_page_url,
      COALESCE(mc.expected_leads, 0) AS expected_leads,
      COALESCE(mc.expected_revenue, 0) AS expected_revenue,
      COALESCE(mc.actual_leads, 0) AS actual_leads,
      COALESCE(mc.actual_revenue, 0) AS actual_revenue,
      COALESCE(mc.tags, ARRAY[]::text[]) AS tags,
      0::int AS leads_generated,
      0::numeric AS open_rate,
      0::numeric AS click_rate,
      0::numeric AS conversion_rate,
      0::int AS email_templates_count,
      0::int AS sms_templates_count,
      0::int AS social_posts_count,
      0::int AS landing_pages_count,
      0::int AS forms_count,
      0::int AS tasks_count,
      mc."createdAt" AS created_at,
      mc."updatedAt" AS updated_at
    FROM marketing_campaigns mc
    WHERE mc.id = ?
  `, [newCampaignId]) as MarketingCampaignRow | undefined;

  if (!inserted) {
    return NextResponse.json({ error: 'Campaign creation failed' }, { status: 500 });
  }

  return NextResponse.json(
    {
      ...inserted,
      type: fromDbChannel(inserted.type),
      status: fromDbStatus(inserted.status),
      stage: toStage(inserted.stage),
      campaign_type: toCampaignModuleType(inserted.campaign_type),
      tags: parseTags(inserted.tags),
    },
    { status: 201 }
  );
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  await ensureCampaignModuleTables();

  const { searchParams } = new URL(req.url);
  const idParam = searchParams.get('id');
  const id = Number(idParam);
  if (!idParam || !Number.isFinite(id) || id <= 0) {
    return NextResponse.json({ error: 'Valid campaign id is required' }, { status: 400 });
  }

  const body = (await req.json()) as Partial<MarketingCampaignRow>;
  const updates: Array<{ column: string; value: string | number | null }> = [];
  let tagsCsvToSet: string | null = null;

  if (Object.prototype.hasOwnProperty.call(body, 'campaign_name')) {
    const name = body.campaign_name?.trim() ?? '';
    if (!name) {
      return NextResponse.json({ error: 'campaign_name is required' }, { status: 400 });
    }
    updates.push({ column: 'name', value: name });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'type')) {
    const requestedType = ALLOWED_TYPES.includes(body.type as CampaignType)
      ? (body.type as CampaignType)
      : 'multi-channel';
    updates.push({ column: 'channel', value: toDbChannel(requestedType) });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'status')) {
    const requestedStatus = ALLOWED_STATUS.includes(body.status as CampaignStatus)
      ? (body.status as CampaignStatus)
      : 'draft';
    updates.push({ column: 'status', value: toDbStatus(requestedStatus) });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'stage')) {
    updates.push({ column: 'stage', value: toStage(body.stage) });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'campaign_type')) {
    updates.push({ column: 'campaign_type', value: toCampaignModuleType(body.campaign_type) });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'description')) {
    updates.push({ column: 'description', value: body.description?.trim() || null });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'objective')) {
    updates.push({ column: 'objective', value: body.objective?.trim() || null });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'start_date')) {
    updates.push({ column: '"startDate"', value: body.start_date ?? null });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'end_date')) {
    updates.push({ column: '"endDate"', value: body.end_date ?? null });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'owner')) {
    updates.push({ column: 'owner', value: body.owner?.trim() || null });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'owner_name')) {
    updates.push({ column: 'owner_name', value: body.owner_name?.trim() || null });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'budget')) {
    updates.push({ column: 'budget', value: body.budget ?? null });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'target_audience')) {
    updates.push({ column: 'target_audience', value: body.target_audience?.trim() || null });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'primary_cta')) {
    updates.push({ column: 'primary_cta', value: body.primary_cta?.trim() || null });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'landing_page_url')) {
    updates.push({ column: 'landing_page_url', value: body.landing_page_url?.trim() || null });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'expected_leads')) {
    updates.push({ column: 'expected_leads', value: body.expected_leads ?? 0 });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'expected_revenue')) {
    updates.push({ column: 'expected_revenue', value: body.expected_revenue ?? 0 });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'actual_leads')) {
    updates.push({ column: 'actual_leads', value: body.actual_leads ?? 0 });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'actual_revenue')) {
    updates.push({ column: 'actual_revenue', value: body.actual_revenue ?? 0 });
  }

  if (Object.prototype.hasOwnProperty.call(body, 'tags')) {
    tagsCsvToSet = parseTags(body.tags).join(',');
  }

  if (updates.length === 0) {
    return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
  }

  const setClause = updates.map((u) => `${u.column} = ?`).join(', ');
  const values = updates.map((u) => u.value);
  if (updates.length > 0) {
    await runStatement(`UPDATE marketing_campaigns SET ${setClause}, "updatedAt" = NOW() WHERE id = ?`, [...values, id]);
  }

  if (tagsCsvToSet !== null) {
    await runStatement(
      `UPDATE marketing_campaigns
       SET tags = CASE WHEN ? = '' THEN ARRAY[]::text[] ELSE string_to_array(?, ',') END,
           "updatedAt" = NOW()
       WHERE id = ?`,
      [tagsCsvToSet, tagsCsvToSet, id]
    );
  }

  const updated = await queryOne<MarketingCampaignRow & { type: string; status: string }>(`
    SELECT
      mc.id,
      mc.name AS campaign_name,
      mc.campaign_type,
      mc.description,
      mc.objective,
      mc.channel AS type,
      mc."startDate" AS start_date,
      mc."endDate" AS end_date,
      mc.status,
      mc.stage,
      NULL::bigint AS owner_user_id,
      mc.owner_name,
      mc.owner,
      CAST(COALESCE(mc.budget, 0) AS numeric) AS budget,
      CAST(mc.target_audience AS text) AS target_audience,
      mc.primary_cta,
      mc.landing_page_url,
      COALESCE(mc.expected_leads, 0) AS expected_leads,
      COALESCE(mc.expected_revenue, 0) AS expected_revenue,
      COALESCE(mc.actual_leads, 0) AS actual_leads,
      COALESCE(mc.actual_revenue, 0) AS actual_revenue,
      COALESCE(mc.tags, ARRAY[]::text[]) AS tags,
      0::int AS leads_generated,
      0::numeric AS open_rate,
      0::numeric AS click_rate,
      0::numeric AS conversion_rate,
      0::int AS email_templates_count,
      0::int AS sms_templates_count,
      0::int AS social_posts_count,
      0::int AS landing_pages_count,
      0::int AS forms_count,
      0::int AS tasks_count,
      mc."createdAt" AS created_at,
      mc."updatedAt" AS updated_at
    FROM marketing_campaigns mc
    WHERE mc.id = ?
  `, [id]);

  if (!updated) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  await recordCampaignActivity(id, 'Updated', `Campaign ${updated.campaign_name} was updated.`);

  return NextResponse.json({
    ...updated,
    type: fromDbChannel(updated.type),
    status: fromDbStatus(updated.status),
    stage: toStage(updated.stage),
    campaign_type: toCampaignModuleType(updated.campaign_type),
    tags: parseTags(updated.tags),
  });
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  await ensureCampaignModuleTables();

  const { searchParams } = new URL(req.url);
  const idParam = searchParams.get('id');
  const id = Number(idParam);
  if (!idParam || !Number.isFinite(id) || id <= 0) {
    return NextResponse.json({ error: 'Valid campaign id is required' }, { status: 400 });
  }

  const existing = await queryOne<{ id: number }>('SELECT id FROM marketing_campaigns WHERE id = ?', [id]);
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  await recordCampaignActivity(id, 'Deleted', 'Campaign was deleted.');
  await runStatement('DELETE FROM marketing_campaigns WHERE id = ?', [id]);
  return NextResponse.json({ ok: true });
}
