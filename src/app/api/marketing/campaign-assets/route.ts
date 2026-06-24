import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { queryAll, runStatement } from '@/lib/db-client';
import { ensureCampaignModuleTables, recordCampaignActivity } from '@/lib/marketing-campaign-module';

type AssetType = 'email' | 'sms' | 'social' | 'landing' | 'form' | 'task';

const ALLOWED_ASSET_TYPES: AssetType[] = ['email', 'sms', 'social', 'landing', 'form', 'task'];

function isAssetType(value: unknown): value is AssetType {
  return ALLOWED_ASSET_TYPES.includes(String(value) as AssetType);
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  await ensureCampaignModuleTables();

  const { searchParams } = new URL(req.url);
  const campaignId = Number(searchParams.get('campaignId'));
  if (!Number.isFinite(campaignId) || campaignId <= 0) {
    return NextResponse.json({ error: 'Valid campaignId is required' }, { status: 400 });
  }

  const assets = await Promise.all([
    queryAll(
      `SELECT id, campaign_id, template_name, subject, body, status, scheduled_date, sent_date, open_rate, click_rate, created_at, updated_at
       FROM marketing_email_templates WHERE campaign_id = ? ORDER BY created_at DESC`,
      [campaignId]
    ),
    queryAll(
      `SELECT id, campaign_id, template_name, message, status, scheduled_date, sent_count, delivery_rate, created_at, updated_at
       FROM marketing_sms_templates WHERE campaign_id = ? ORDER BY created_at DESC`,
      [campaignId]
    ),
    queryAll(
      `SELECT id, campaign_id, post_title, platform, post_content, status, scheduled_date, published_date, engagement, created_at, updated_at
       FROM marketing_social_posts WHERE campaign_id = ? ORDER BY created_at DESC`,
      [campaignId]
    ),
    queryAll(
      `SELECT id, campaign_id, page_name, url_slug, headline, description, cta, visits, conversions, conversion_rate, "createdAt" AS created_at, "updatedAt" AS updated_at
       FROM marketing_landing_pages WHERE campaign_id = ? ORDER BY "createdAt" DESC`,
      [campaignId]
    ),
    queryAll(
      `SELECT id, campaign_id, form_name, fields, submissions, conversion_rate, "createdAt" AS created_at, "updatedAt" AS updated_at
       FROM marketing_forms WHERE campaign_id = ? ORDER BY "createdAt" DESC`,
      [campaignId]
    ),
    queryAll(
      `SELECT id, campaign_id, task_name, assigned_to, due_date, status, created_at, updated_at
       FROM marketing_campaign_tasks WHERE campaign_id = ? ORDER BY created_at DESC`,
      [campaignId]
    ),
  ]);

  return NextResponse.json({
    emails: assets[0],
    sms: assets[1],
    social_posts: assets[2],
    landing_pages: assets[3],
    forms: assets[4],
    tasks: assets[5],
  });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  await ensureCampaignModuleTables();

  const body = (await req.json()) as Record<string, unknown>;
  const campaignId = Number(body.campaignId);
  if (!Number.isFinite(campaignId) || campaignId <= 0) {
    return NextResponse.json({ error: 'Valid campaignId is required' }, { status: 400 });
  }

  if (!isAssetType(body.assetType)) {
    return NextResponse.json({ error: 'Valid assetType is required' }, { status: 400 });
  }

  const assetType = body.assetType;

  if (assetType === 'email') {
    const templateName = String(body.template_name ?? '').trim();
    const subject = String(body.subject ?? '').trim();
    const contentBody = String(body.body ?? '').trim();
    if (!templateName || !subject || !contentBody) {
      return NextResponse.json({ error: 'template_name, subject and body are required' }, { status: 400 });
    }

    await runStatement(
      `INSERT INTO marketing_email_templates (campaign_id, template_name, subject, body, status, scheduled_date, sent_date, open_rate, click_rate, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [
        campaignId,
        templateName,
        subject,
        contentBody,
        String(body.status ?? 'Draft'),
        body.scheduled_date ? String(body.scheduled_date) : null,
        body.sent_date ? String(body.sent_date) : null,
        Number(body.open_rate ?? 0),
        Number(body.click_rate ?? 0),
      ]
    );

    await recordCampaignActivity(campaignId, 'Emails Sent', `Template created: ${templateName}`);
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  if (assetType === 'sms') {
    const templateName = String(body.template_name ?? '').trim();
    const message = String(body.message ?? '').trim();
    if (!templateName || !message) {
      return NextResponse.json({ error: 'template_name and message are required' }, { status: 400 });
    }

    await runStatement(
      `INSERT INTO marketing_sms_templates (campaign_id, template_name, message, status, scheduled_date, sent_count, delivery_rate, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [
        campaignId,
        templateName,
        message,
        String(body.status ?? 'Draft'),
        body.scheduled_date ? String(body.scheduled_date) : null,
        Number(body.sent_count ?? 0),
        Number(body.delivery_rate ?? 0),
      ]
    );

    await recordCampaignActivity(campaignId, 'SMS Sent', `SMS template created: ${templateName}`);
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  if (assetType === 'social') {
    const postTitle = String(body.post_title ?? '').trim();
    const platform = String(body.platform ?? '').trim();
    const postContent = String(body.post_content ?? '').trim();
    if (!postTitle || !platform || !postContent) {
      return NextResponse.json({ error: 'post_title, platform and post_content are required' }, { status: 400 });
    }

    await runStatement(
      `INSERT INTO marketing_social_posts (campaign_id, post_title, platform, post_content, status, scheduled_date, published_date, engagement, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [
        campaignId,
        postTitle,
        platform,
        postContent,
        String(body.status ?? 'Draft'),
        body.scheduled_date ? String(body.scheduled_date) : null,
        body.published_date ? String(body.published_date) : null,
        Number(body.engagement ?? 0),
      ]
    );

    await recordCampaignActivity(campaignId, 'Posts Published', `Social post drafted: ${postTitle}`);
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  if (assetType === 'landing') {
    const pageName = String(body.page_name ?? '').trim();
    const urlSlug = String(body.url_slug ?? '').trim();
    const headline = String(body.headline ?? '').trim();
    const description = String(body.description ?? '').trim();
    const cta = String(body.cta ?? '').trim();
    if (!pageName || !urlSlug || !headline) {
      return NextResponse.json({ error: 'page_name, url_slug and headline are required' }, { status: 400 });
    }

    await runStatement(
      `INSERT INTO marketing_landing_pages (campaign_id, page_name, url_slug, headline, description, cta, visits, conversions, conversion_rate, title, slug, content, "isPublished", "createdAt", "updatedAt")
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}'::jsonb, false, NOW(), NOW())`,
      [
        campaignId,
        pageName,
        urlSlug,
        headline,
        description || null,
        cta || null,
        Number(body.visits ?? 0),
        Number(body.conversions ?? 0),
        Number(body.conversion_rate ?? 0),
        pageName,
        urlSlug,
      ]
    );

    await recordCampaignActivity(campaignId, 'Landing Page Visits', `Landing page created: ${pageName}`);
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  if (assetType === 'form') {
    const formName = String(body.form_name ?? '').trim();
    if (!formName) {
      return NextResponse.json({ error: 'form_name is required' }, { status: 400 });
    }

    const fields = Array.isArray(body.fields) ? body.fields : [];
    const slug = `${formName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`;

    await runStatement(
      `INSERT INTO marketing_forms (campaign_id, form_name, fields, submissions, conversion_rate, name, slug, schema, "isActive", "createdAt", "updatedAt")
       VALUES (?, ?, ?::jsonb, ?, ?, ?, ?, ?::jsonb, true, NOW(), NOW())`,
      [
        campaignId,
        formName,
        JSON.stringify(fields),
        Number(body.submissions ?? 0),
        Number(body.conversion_rate ?? 0),
        formName,
        slug,
        JSON.stringify({ fields }),
      ]
    );

    await recordCampaignActivity(campaignId, 'Leads Generated', `Lead form created: ${formName}`);
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const taskName = String(body.task_name ?? '').trim();
  if (!taskName) {
    return NextResponse.json({ error: 'task_name is required' }, { status: 400 });
  }

  await runStatement(
    `INSERT INTO marketing_campaign_tasks (campaign_id, task_name, assigned_to, due_date, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, NOW(), NOW())`,
    [
      campaignId,
      taskName,
      body.assigned_to ? String(body.assigned_to) : null,
      body.due_date ? String(body.due_date) : null,
      body.status ? String(body.status) : 'Pending',
    ]
  );

  await recordCampaignActivity(campaignId, 'Created', `Task created: ${taskName}`);
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  await ensureCampaignModuleTables();

  const body = (await req.json()) as Record<string, unknown>;
  const campaignId = Number(body.campaignId);
  const assetId = Number(body.assetId);
  if (!Number.isFinite(campaignId) || campaignId <= 0) {
    return NextResponse.json({ error: 'Valid campaignId is required' }, { status: 400 });
  }
  if (!Number.isFinite(assetId) || assetId <= 0) {
    return NextResponse.json({ error: 'Valid assetId is required' }, { status: 400 });
  }

  if (!isAssetType(body.assetType)) {
    return NextResponse.json({ error: 'Valid assetType is required' }, { status: 400 });
  }

  const assetType = body.assetType;

  if (assetType === 'email') {
    const templateName = String(body.template_name ?? '').trim();
    const subject = String(body.subject ?? '').trim();
    const contentBody = String(body.body ?? '').trim();
    if (!templateName || !subject || !contentBody) {
      return NextResponse.json({ error: 'template_name, subject and body are required' }, { status: 400 });
    }

    const result = await runStatement(
      `UPDATE marketing_email_templates
       SET template_name = ?, subject = ?, body = ?, status = ?, scheduled_date = ?, sent_date = ?, open_rate = ?, click_rate = ?, updated_at = NOW()
       WHERE id = ? AND campaign_id = ?`,
      [
        templateName,
        subject,
        contentBody,
        String(body.status ?? 'Draft'),
        body.scheduled_date ? String(body.scheduled_date) : null,
        body.sent_date ? String(body.sent_date) : null,
        Number(body.open_rate ?? 0),
        Number(body.click_rate ?? 0),
        assetId,
        campaignId,
      ]
    );

    if ((result.rowCount ?? 0) === 0) {
      return NextResponse.json({ error: 'Email asset not found' }, { status: 404 });
    }

    await recordCampaignActivity(campaignId, 'Emails Sent', `Template updated: ${templateName}`);
    return NextResponse.json({ ok: true });
  }

  if (assetType === 'sms') {
    const templateName = String(body.template_name ?? '').trim();
    const message = String(body.message ?? '').trim();
    if (!templateName || !message) {
      return NextResponse.json({ error: 'template_name and message are required' }, { status: 400 });
    }

    const result = await runStatement(
      `UPDATE marketing_sms_templates
       SET template_name = ?, message = ?, status = ?, scheduled_date = ?, sent_count = ?, delivery_rate = ?, updated_at = NOW()
       WHERE id = ? AND campaign_id = ?`,
      [
        templateName,
        message,
        String(body.status ?? 'Draft'),
        body.scheduled_date ? String(body.scheduled_date) : null,
        Number(body.sent_count ?? 0),
        Number(body.delivery_rate ?? 0),
        assetId,
        campaignId,
      ]
    );

    if ((result.rowCount ?? 0) === 0) {
      return NextResponse.json({ error: 'SMS asset not found' }, { status: 404 });
    }

    await recordCampaignActivity(campaignId, 'SMS Sent', `SMS template updated: ${templateName}`);
    return NextResponse.json({ ok: true });
  }

  if (assetType === 'social') {
    const postTitle = String(body.post_title ?? '').trim();
    const platform = String(body.platform ?? '').trim();
    const postContent = String(body.post_content ?? '').trim();
    if (!postTitle || !platform || !postContent) {
      return NextResponse.json({ error: 'post_title, platform and post_content are required' }, { status: 400 });
    }

    const result = await runStatement(
      `UPDATE marketing_social_posts
       SET post_title = ?, platform = ?, post_content = ?, status = ?, scheduled_date = ?, published_date = ?, engagement = ?, updated_at = NOW()
       WHERE id = ? AND campaign_id = ?`,
      [
        postTitle,
        platform,
        postContent,
        String(body.status ?? 'Draft'),
        body.scheduled_date ? String(body.scheduled_date) : null,
        body.published_date ? String(body.published_date) : null,
        Number(body.engagement ?? 0),
        assetId,
        campaignId,
      ]
    );

    if ((result.rowCount ?? 0) === 0) {
      return NextResponse.json({ error: 'Social asset not found' }, { status: 404 });
    }

    await recordCampaignActivity(campaignId, 'Posts Published', `Social post updated: ${postTitle}`);
    return NextResponse.json({ ok: true });
  }

  if (assetType === 'landing') {
    const pageName = String(body.page_name ?? '').trim();
    const urlSlug = String(body.url_slug ?? '').trim();
    const headline = String(body.headline ?? '').trim();
    if (!pageName || !urlSlug || !headline) {
      return NextResponse.json({ error: 'page_name, url_slug and headline are required' }, { status: 400 });
    }

    const result = await runStatement(
      `UPDATE marketing_landing_pages
       SET page_name = ?, url_slug = ?, headline = ?, description = ?, cta = ?, visits = ?, conversions = ?, conversion_rate = ?, title = ?, slug = ?, "updatedAt" = NOW()
       WHERE id = ? AND campaign_id = ?`,
      [
        pageName,
        urlSlug,
        headline,
        body.description ? String(body.description).trim() : null,
        body.cta ? String(body.cta).trim() : null,
        Number(body.visits ?? 0),
        Number(body.conversions ?? 0),
        Number(body.conversion_rate ?? 0),
        pageName,
        urlSlug,
        assetId,
        campaignId,
      ]
    );

    if ((result.rowCount ?? 0) === 0) {
      return NextResponse.json({ error: 'Landing page asset not found' }, { status: 404 });
    }

    await recordCampaignActivity(campaignId, 'Landing Page Visits', `Landing page updated: ${pageName}`);
    return NextResponse.json({ ok: true });
  }

  if (assetType === 'form') {
    const formName = String(body.form_name ?? '').trim();
    if (!formName) {
      return NextResponse.json({ error: 'form_name is required' }, { status: 400 });
    }

    const fields = Array.isArray(body.fields) ? body.fields : [];

    const result = await runStatement(
      `UPDATE marketing_forms
       SET form_name = ?, fields = ?::jsonb, submissions = ?, conversion_rate = ?, name = ?, schema = ?::jsonb, "updatedAt" = NOW()
       WHERE id = ? AND campaign_id = ?`,
      [
        formName,
        JSON.stringify(fields),
        Number(body.submissions ?? 0),
        Number(body.conversion_rate ?? 0),
        formName,
        JSON.stringify({ fields }),
        assetId,
        campaignId,
      ]
    );

    if ((result.rowCount ?? 0) === 0) {
      return NextResponse.json({ error: 'Form asset not found' }, { status: 404 });
    }

    await recordCampaignActivity(campaignId, 'Leads Generated', `Lead form updated: ${formName}`);
    return NextResponse.json({ ok: true });
  }

  const taskName = String(body.task_name ?? '').trim();
  if (!taskName) {
    return NextResponse.json({ error: 'task_name is required' }, { status: 400 });
  }

  const result = await runStatement(
    `UPDATE marketing_campaign_tasks
     SET task_name = ?, assigned_to = ?, due_date = ?, status = ?, updated_at = NOW()
     WHERE id = ? AND campaign_id = ?`,
    [
      taskName,
      body.assigned_to ? String(body.assigned_to) : null,
      body.due_date ? String(body.due_date) : null,
      body.status ? String(body.status) : 'Pending',
      assetId,
      campaignId,
    ]
  );

  if ((result.rowCount ?? 0) === 0) {
    return NextResponse.json({ error: 'Task asset not found' }, { status: 404 });
  }

  await recordCampaignActivity(campaignId, 'Created', `Task updated: ${taskName}`);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  await ensureCampaignModuleTables();

  const { searchParams } = new URL(req.url);
  const campaignId = Number(searchParams.get('campaignId'));
  const assetId = Number(searchParams.get('assetId'));
  const assetTypeRaw = searchParams.get('assetType');

  if (!Number.isFinite(campaignId) || campaignId <= 0) {
    return NextResponse.json({ error: 'Valid campaignId is required' }, { status: 400 });
  }
  if (!Number.isFinite(assetId) || assetId <= 0) {
    return NextResponse.json({ error: 'Valid assetId is required' }, { status: 400 });
  }
  if (!isAssetType(assetTypeRaw)) {
    return NextResponse.json({ error: 'Valid assetType is required' }, { status: 400 });
  }

  const assetType = assetTypeRaw;

  if (assetType === 'email') {
    const result = await runStatement('DELETE FROM marketing_email_templates WHERE id = ? AND campaign_id = ?', [assetId, campaignId]);
    if ((result.rowCount ?? 0) === 0) return NextResponse.json({ error: 'Email asset not found' }, { status: 404 });
    await recordCampaignActivity(campaignId, 'Emails Sent', `Email template deleted: #${assetId}`);
    return NextResponse.json({ ok: true });
  }

  if (assetType === 'sms') {
    const result = await runStatement('DELETE FROM marketing_sms_templates WHERE id = ? AND campaign_id = ?', [assetId, campaignId]);
    if ((result.rowCount ?? 0) === 0) return NextResponse.json({ error: 'SMS asset not found' }, { status: 404 });
    await recordCampaignActivity(campaignId, 'SMS Sent', `SMS template deleted: #${assetId}`);
    return NextResponse.json({ ok: true });
  }

  if (assetType === 'social') {
    const result = await runStatement('DELETE FROM marketing_social_posts WHERE id = ? AND campaign_id = ?', [assetId, campaignId]);
    if ((result.rowCount ?? 0) === 0) return NextResponse.json({ error: 'Social asset not found' }, { status: 404 });
    await recordCampaignActivity(campaignId, 'Posts Published', `Social post deleted: #${assetId}`);
    return NextResponse.json({ ok: true });
  }

  if (assetType === 'landing') {
    const result = await runStatement('DELETE FROM marketing_landing_pages WHERE id = ? AND campaign_id = ?', [assetId, campaignId]);
    if ((result.rowCount ?? 0) === 0) return NextResponse.json({ error: 'Landing page asset not found' }, { status: 404 });
    await recordCampaignActivity(campaignId, 'Landing Page Visits', `Landing page deleted: #${assetId}`);
    return NextResponse.json({ ok: true });
  }

  if (assetType === 'form') {
    const result = await runStatement('DELETE FROM marketing_forms WHERE id = ? AND campaign_id = ?', [assetId, campaignId]);
    if ((result.rowCount ?? 0) === 0) return NextResponse.json({ error: 'Form asset not found' }, { status: 404 });
    await recordCampaignActivity(campaignId, 'Leads Generated', `Form deleted: #${assetId}`);
    return NextResponse.json({ ok: true });
  }

  const result = await runStatement('DELETE FROM marketing_campaign_tasks WHERE id = ? AND campaign_id = ?', [assetId, campaignId]);
  if ((result.rowCount ?? 0) === 0) return NextResponse.json({ error: 'Task asset not found' }, { status: 404 });
  await recordCampaignActivity(campaignId, 'Created', `Task deleted: #${assetId}`);
  return NextResponse.json({ ok: true });
}
