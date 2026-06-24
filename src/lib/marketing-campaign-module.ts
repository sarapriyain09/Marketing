import { queryAll, queryOne, runStatement } from '@/lib/db-client';
import { randomUUID } from 'crypto';

export const CAMPAIGN_STAGES = ['Draft', 'Planned', 'Active', 'Completed', 'Cancelled'] as const;
export const CAMPAIGN_TYPES = ['Product Launch', 'Awareness', 'Lead Generation', 'Retention', 'Webinar', 'Event', 'Nurture', 'Other'] as const;

export const ASSET_TYPES = ['email', 'sms', 'social', 'landing', 'form', 'task'] as const;

export type CampaignStage = (typeof CAMPAIGN_STAGES)[number];
export type CampaignType = (typeof CAMPAIGN_TYPES)[number];
export type AssetType = (typeof ASSET_TYPES)[number];

let bootstrapped = false;

const DEFAULT_CAMPAIGN_NAME = 'Velynxia AI Media Launch';

async function ensureDefaultShowcaseCampaign(): Promise<void> {
  const existingCampaign = await queryOne<{ id: number }>(
    'SELECT id FROM marketing_campaigns WHERE name = ? ORDER BY id ASC LIMIT 1',
    [DEFAULT_CAMPAIGN_NAME]
  );

  let campaignId = existingCampaign?.id;

  if (!campaignId) {
    const uuid = randomUUID();
    const result = await runStatement(
      `INSERT INTO marketing_campaigns
        (id_text_legacy, uuid, name, campaign_type, description, objective, channel, status, stage, owner_name, owner, budget, target_audience, primary_cta, landing_page_url, expected_leads, expected_revenue, actual_leads, actual_revenue, tags, "startDate", "endDate", "createdAt", "updatedAt")
       VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ARRAY['velynxia','launch','ai-media'], NOW() - INTERVAL '14 days', NOW() + INTERVAL '45 days', NOW(), NOW())`,
      [
        uuid,
        uuid,
        DEFAULT_CAMPAIGN_NAME,
        'Product Launch',
        'Demonstration campaign for the Velynxia AI Media Suite launch.',
        'Generate qualified demos from LinkedIn, email, SMS, and landing page funnels.',
        'WEB',
        'ACTIVE',
        'Active',
        'Velynxia Marketing',
        'Velynxia Marketing',
        25000,
        'B2B founders and growth leaders in UK tech and media businesses',
        'Book a Demo',
        '/marketing/landing-pages/velynxia-ai-media-launch',
        320,
        125000,
        96,
        41250,
      ]
    );
    campaignId = Number(result.lastInsertId);
  }

  if (!campaignId || !Number.isFinite(campaignId)) return;

  await runStatement(
    `INSERT INTO marketing_campaign_analytics
      (campaign_id, leads, opportunities, revenue, email_opens, email_clicks, landing_page_visits, demo_requests, conversion_rate, cost_per_lead, roi, created_at, updated_at)
     VALUES
      (?, 96, 28, 41250, 1240, 318, 1860, 34, 18.30, 41.70, 165.00, NOW(), NOW())
     ON CONFLICT (campaign_id)
     DO UPDATE SET
      leads = GREATEST(marketing_campaign_analytics.leads, EXCLUDED.leads),
      opportunities = GREATEST(marketing_campaign_analytics.opportunities, EXCLUDED.opportunities),
      revenue = GREATEST(marketing_campaign_analytics.revenue, EXCLUDED.revenue),
      email_opens = GREATEST(marketing_campaign_analytics.email_opens, EXCLUDED.email_opens),
      email_clicks = GREATEST(marketing_campaign_analytics.email_clicks, EXCLUDED.email_clicks),
      landing_page_visits = GREATEST(marketing_campaign_analytics.landing_page_visits, EXCLUDED.landing_page_visits),
      demo_requests = GREATEST(marketing_campaign_analytics.demo_requests, EXCLUDED.demo_requests),
      conversion_rate = GREATEST(marketing_campaign_analytics.conversion_rate, EXCLUDED.conversion_rate),
      cost_per_lead = LEAST(NULLIF(marketing_campaign_analytics.cost_per_lead, 0), EXCLUDED.cost_per_lead),
      roi = GREATEST(marketing_campaign_analytics.roi, EXCLUDED.roi),
      updated_at = NOW()`,
    [campaignId]
  );

  const postsCountRow = await queryOne<{ c: number }>('SELECT COUNT(*)::int AS c FROM marketing_social_posts WHERE campaign_id = ?', [campaignId]);
  const emailsCountRow = await queryOne<{ c: number }>('SELECT COUNT(*)::int AS c FROM marketing_email_templates WHERE campaign_id = ?', [campaignId]);
  const smsCountRow = await queryOne<{ c: number }>('SELECT COUNT(*)::int AS c FROM marketing_sms_templates WHERE campaign_id = ?', [campaignId]);
  const landingCountRow = await queryOne<{ c: number }>('SELECT COUNT(*)::int AS c FROM marketing_landing_pages WHERE campaign_id = ?', [campaignId]);
  const tasksCountRow = await queryOne<{ c: number }>('SELECT COUNT(*)::int AS c FROM marketing_campaign_tasks WHERE campaign_id = ?', [campaignId]);

  const existingPosts = Number(postsCountRow?.c ?? 0);
  const existingEmails = Number(emailsCountRow?.c ?? 0);
  const existingSms = Number(smsCountRow?.c ?? 0);
  const existingLandingPages = Number(landingCountRow?.c ?? 0);
  const existingTasks = Number(tasksCountRow?.c ?? 0);

  for (let i = existingPosts; i < 30; i += 1) {
    const postNumber = i + 1;
    await runStatement(
      `INSERT INTO marketing_social_posts
        (campaign_id, post_title, platform, post_content, status, scheduled_date, published_date, engagement, created_at, updated_at)
       VALUES
        (?, ?, 'LinkedIn', ?, 'Scheduled', NOW() + (? * INTERVAL '1 day'), NULL, ?, NOW(), NOW())`,
      [
        campaignId,
        `LinkedIn Launch Post ${postNumber}`,
        `Velynxia AI Media Launch Day ${postNumber}: practical GTM insight with a CTA to book a discovery demo.`,
        postNumber,
        40 + postNumber * 3,
      ]
    );
  }

  const emailTemplates = [
    { name: 'Launch Announcement', subject: 'Introducing Velynxia AI Media Suite' },
    { name: 'Problem Agitation', subject: 'Still stitching fragmented marketing tools?' },
    { name: 'Case Study', subject: 'How teams cut lead response time with Velynxia' },
    { name: 'Demo Invitation', subject: 'Reserve your Velynxia AI demo slot' },
    { name: 'Final Reminder', subject: 'Last call: launch offer ends this week' },
  ];

  for (let i = existingEmails; i < 5; i += 1) {
    const template = emailTemplates[i % emailTemplates.length];
    await runStatement(
      `INSERT INTO marketing_email_templates
        (campaign_id, template_name, subject, body, status, scheduled_date, sent_date, open_rate, click_rate, created_at, updated_at)
       VALUES
        (?, ?, ?, ?, 'Scheduled', NOW() + (? * INTERVAL '2 days'), NULL, ?, ?, NOW(), NOW())`,
      [
        campaignId,
        template.name,
        template.subject,
        'Hi {{first_name}}, we are launching Velynxia AI Media Suite to help your team orchestrate campaigns faster. Reply to book a guided demo.',
        i + 1,
        24 + i * 2,
        5 + i,
      ]
    );
  }

  for (let i = existingSms; i < 2; i += 1) {
    const templateNumber = i + 1;
    await runStatement(
      `INSERT INTO marketing_sms_templates
        (campaign_id, template_name, message, status, scheduled_date, sent_count, delivery_rate, created_at, updated_at)
       VALUES
        (?, ?, ?, 'Scheduled', NOW() + (? * INTERVAL '3 days'), ?, ?, NOW(), NOW())`,
      [
        campaignId,
        `Launch SMS ${templateNumber}`,
        'Velynxia AI Media is live. Book a demo in 2 clicks: {{demo_link}}',
        templateNumber,
        140 + templateNumber * 25,
        97.5,
      ]
    );
  }

  if (existingLandingPages < 1) {
    await runStatement(
      `INSERT INTO marketing_landing_pages
        (campaign_id, page_name, url_slug, headline, description, cta, visits, conversions, conversion_rate, title, slug, content, "isPublished", "createdAt", "updatedAt")
       VALUES
        (?, 'Velynxia AI Media Launch Page', 'velynxia-ai-media-launch', 'Launch Smarter Campaigns With Velynxia AI Media', 'Unify LinkedIn, email, SMS, landing pages, and analytics into one campaign cockpit.', 'Book a Demo', 1860, 34, 1.83, 'Velynxia AI Media Launch Page', 'velynxia-ai-media-launch', '{}'::jsonb, true, NOW(), NOW())`,
      [campaignId]
    );
  }

  const taskLabels = [
    'Finalize creative brief',
    'Approve launch visual set',
    'QA landing page analytics tags',
    'Schedule LinkedIn week 1 cadence',
    'Segment warm prospects',
    'Prepare demo SDR call script',
    'Align outreach with Sales',
    'Review launch CTA copy',
    'Set webinar follow-up sequence',
    'Publish customer proof snippets',
  ];

  for (let i = existingTasks; i < 20; i += 1) {
    const taskNo = i + 1;
    await runStatement(
      `INSERT INTO marketing_campaign_tasks
        (campaign_id, task_name, assigned_to, due_date, status, created_at, updated_at)
       VALUES
        (?, ?, ?, CURRENT_DATE + (? * INTERVAL '1 day'), ?, NOW(), NOW())`,
      [
        campaignId,
        `${taskLabels[i % taskLabels.length]} #${taskNo}`,
        i % 2 === 0 ? 'Growth Lead' : 'Campaign Ops',
        taskNo,
        taskNo <= 4 ? 'Completed' : taskNo <= 12 ? 'In Progress' : 'Pending',
      ]
    );
  }
}

export async function ensureCampaignModuleTables(): Promise<void> {
  if (bootstrapped) return;

  await runStatement(`
    ALTER TABLE marketing_campaigns
      ADD COLUMN IF NOT EXISTS campaign_type text,
      ADD COLUMN IF NOT EXISTS description text,
      ADD COLUMN IF NOT EXISTS objective text,
      ADD COLUMN IF NOT EXISTS budget numeric(14,2),
      ADD COLUMN IF NOT EXISTS owner_name text,
      ADD COLUMN IF NOT EXISTS owner text,
      ADD COLUMN IF NOT EXISTS target_audience text,
      ADD COLUMN IF NOT EXISTS primary_cta text,
      ADD COLUMN IF NOT EXISTS landing_page_url text,
      ADD COLUMN IF NOT EXISTS expected_leads integer,
      ADD COLUMN IF NOT EXISTS expected_revenue numeric(14,2),
      ADD COLUMN IF NOT EXISTS actual_leads integer DEFAULT 0,
      ADD COLUMN IF NOT EXISTS actual_revenue numeric(14,2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS tags text[] DEFAULT ARRAY[]::text[],
      ADD COLUMN IF NOT EXISTS stage text DEFAULT 'Draft'
  `);

  await runStatement("UPDATE marketing_campaigns SET campaign_type = COALESCE(campaign_type, 'Other')");
  await runStatement("UPDATE marketing_campaigns SET stage = COALESCE(NULLIF(stage, ''), CASE WHEN status = 'ACTIVE' THEN 'Active' WHEN status = 'COMPLETED' THEN 'Completed' ELSE 'Draft' END)");

  await runStatement(`
    CREATE TABLE IF NOT EXISTS marketing_email_templates (
      id BIGSERIAL PRIMARY KEY,
      campaign_id BIGINT REFERENCES marketing_campaigns(id) ON DELETE CASCADE,
      template_name text NOT NULL,
      subject text NOT NULL,
      body text NOT NULL,
      status text DEFAULT 'Draft',
      scheduled_date timestamptz,
      sent_date timestamptz,
      open_rate numeric(6,2) DEFAULT 0,
      click_rate numeric(6,2) DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT NOW(),
      updated_at timestamptz NOT NULL DEFAULT NOW()
    )
  `);

  await runStatement(`
    CREATE TABLE IF NOT EXISTS marketing_sms_templates (
      id BIGSERIAL PRIMARY KEY,
      campaign_id BIGINT REFERENCES marketing_campaigns(id) ON DELETE CASCADE,
      template_name text NOT NULL,
      message text NOT NULL,
      status text DEFAULT 'Draft',
      scheduled_date timestamptz,
      sent_count integer DEFAULT 0,
      delivery_rate numeric(6,2) DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT NOW(),
      updated_at timestamptz NOT NULL DEFAULT NOW()
    )
  `);

  await runStatement(`
    CREATE TABLE IF NOT EXISTS marketing_social_posts (
      id BIGSERIAL PRIMARY KEY,
      campaign_id BIGINT REFERENCES marketing_campaigns(id) ON DELETE CASCADE,
      post_title text NOT NULL,
      platform text NOT NULL,
      post_content text NOT NULL,
      status text DEFAULT 'Draft',
      scheduled_date timestamptz,
      published_date timestamptz,
      engagement integer DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT NOW(),
      updated_at timestamptz NOT NULL DEFAULT NOW()
    )
  `);

  await runStatement(`
    ALTER TABLE marketing_email_templates
      ADD COLUMN IF NOT EXISTS campaign_id BIGINT,
      ADD COLUMN IF NOT EXISTS template_name text,
      ADD COLUMN IF NOT EXISTS subject text,
      ADD COLUMN IF NOT EXISTS body text,
      ADD COLUMN IF NOT EXISTS status text DEFAULT 'Draft',
      ADD COLUMN IF NOT EXISTS scheduled_date timestamptz,
      ADD COLUMN IF NOT EXISTS sent_date timestamptz,
      ADD COLUMN IF NOT EXISTS open_rate numeric(6,2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS click_rate numeric(6,2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT NOW()
  `);

  await runStatement(`
    ALTER TABLE marketing_sms_templates
      ADD COLUMN IF NOT EXISTS campaign_id BIGINT,
      ADD COLUMN IF NOT EXISTS template_name text,
      ADD COLUMN IF NOT EXISTS message text,
      ADD COLUMN IF NOT EXISTS status text DEFAULT 'Draft',
      ADD COLUMN IF NOT EXISTS scheduled_date timestamptz,
      ADD COLUMN IF NOT EXISTS sent_count integer DEFAULT 0,
      ADD COLUMN IF NOT EXISTS delivery_rate numeric(6,2) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT NOW()
  `);

  await runStatement(`
    ALTER TABLE marketing_social_posts
      ADD COLUMN IF NOT EXISTS campaign_id BIGINT,
      ADD COLUMN IF NOT EXISTS post_title text,
      ADD COLUMN IF NOT EXISTS platform text,
      ADD COLUMN IF NOT EXISTS post_content text,
      ADD COLUMN IF NOT EXISTS status text DEFAULT 'Draft',
      ADD COLUMN IF NOT EXISTS scheduled_date timestamptz,
      ADD COLUMN IF NOT EXISTS published_date timestamptz,
      ADD COLUMN IF NOT EXISTS engagement integer DEFAULT 0,
      ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT NOW()
  `);

  await runStatement(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_email_templates' AND column_name = 'campaignId'
      ) THEN
        EXECUTE 'UPDATE marketing_email_templates SET campaign_id = COALESCE(campaign_id, "campaignId")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_email_templates' AND column_name = 'templateName'
      ) THEN
        EXECUTE 'UPDATE marketing_email_templates SET template_name = COALESCE(template_name, "templateName")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_email_templates' AND column_name = 'scheduledDate'
      ) THEN
        EXECUTE 'UPDATE marketing_email_templates SET scheduled_date = COALESCE(scheduled_date, "scheduledDate")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_email_templates' AND column_name = 'sentDate'
      ) THEN
        EXECUTE 'UPDATE marketing_email_templates SET sent_date = COALESCE(sent_date, "sentDate")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_email_templates' AND column_name = 'openRate'
      ) THEN
        EXECUTE 'UPDATE marketing_email_templates SET open_rate = COALESCE(open_rate, "openRate")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_email_templates' AND column_name = 'clickRate'
      ) THEN
        EXECUTE 'UPDATE marketing_email_templates SET click_rate = COALESCE(click_rate, "clickRate")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_email_templates' AND column_name = 'createdAt'
      ) THEN
        EXECUTE 'UPDATE marketing_email_templates SET created_at = COALESCE(created_at, "createdAt")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_email_templates' AND column_name = 'updatedAt'
      ) THEN
        EXECUTE 'UPDATE marketing_email_templates SET updated_at = COALESCE(updated_at, "updatedAt")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_sms_templates' AND column_name = 'campaignId'
      ) THEN
        EXECUTE 'UPDATE marketing_sms_templates SET campaign_id = COALESCE(campaign_id, "campaignId")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_sms_templates' AND column_name = 'templateName'
      ) THEN
        EXECUTE 'UPDATE marketing_sms_templates SET template_name = COALESCE(template_name, "templateName")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_sms_templates' AND column_name = 'scheduledDate'
      ) THEN
        EXECUTE 'UPDATE marketing_sms_templates SET scheduled_date = COALESCE(scheduled_date, "scheduledDate")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_sms_templates' AND column_name = 'sentCount'
      ) THEN
        EXECUTE 'UPDATE marketing_sms_templates SET sent_count = COALESCE(sent_count, "sentCount")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_sms_templates' AND column_name = 'deliveryRate'
      ) THEN
        EXECUTE 'UPDATE marketing_sms_templates SET delivery_rate = COALESCE(delivery_rate, "deliveryRate")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_sms_templates' AND column_name = 'createdAt'
      ) THEN
        EXECUTE 'UPDATE marketing_sms_templates SET created_at = COALESCE(created_at, "createdAt")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_sms_templates' AND column_name = 'updatedAt'
      ) THEN
        EXECUTE 'UPDATE marketing_sms_templates SET updated_at = COALESCE(updated_at, "updatedAt")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_social_posts' AND column_name = 'campaignId'
      ) THEN
        EXECUTE 'UPDATE marketing_social_posts SET campaign_id = COALESCE(campaign_id, "campaignId")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_social_posts' AND column_name = 'postTitle'
      ) THEN
        EXECUTE 'UPDATE marketing_social_posts SET post_title = COALESCE(post_title, "postTitle")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_social_posts' AND column_name = 'postContent'
      ) THEN
        EXECUTE 'UPDATE marketing_social_posts SET post_content = COALESCE(post_content, "postContent")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_social_posts' AND column_name = 'scheduledDate'
      ) THEN
        EXECUTE 'UPDATE marketing_social_posts SET scheduled_date = COALESCE(scheduled_date, "scheduledDate")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_social_posts' AND column_name = 'publishedDate'
      ) THEN
        EXECUTE 'UPDATE marketing_social_posts SET published_date = COALESCE(published_date, "publishedDate")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_social_posts' AND column_name = 'createdAt'
      ) THEN
        EXECUTE 'UPDATE marketing_social_posts SET created_at = COALESCE(created_at, "createdAt")';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_social_posts' AND column_name = 'updatedAt'
      ) THEN
        EXECUTE 'UPDATE marketing_social_posts SET updated_at = COALESCE(updated_at, "updatedAt")';
      END IF;
    END $$
  `);

  await runStatement(`
    ALTER TABLE marketing_landing_pages
      ADD COLUMN IF NOT EXISTS campaign_id BIGINT,
      ADD COLUMN IF NOT EXISTS page_name text,
      ADD COLUMN IF NOT EXISTS url_slug text,
      ADD COLUMN IF NOT EXISTS headline text,
      ADD COLUMN IF NOT EXISTS description text,
      ADD COLUMN IF NOT EXISTS cta text,
      ADD COLUMN IF NOT EXISTS visits integer DEFAULT 0,
      ADD COLUMN IF NOT EXISTS conversions integer DEFAULT 0,
      ADD COLUMN IF NOT EXISTS conversion_rate numeric(6,2) DEFAULT 0
  `);

  await runStatement(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_landing_pages' AND column_name = 'campaignId'
      ) THEN
        EXECUTE 'UPDATE marketing_landing_pages SET campaign_id = COALESCE(campaign_id, "campaignId")';
      END IF;
    END $$
  `);

  await runStatement(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'marketing_landing_pages_campaign_id_fkey'
      ) THEN
        ALTER TABLE marketing_landing_pages
          ADD CONSTRAINT marketing_landing_pages_campaign_id_fkey
          FOREIGN KEY (campaign_id) REFERENCES marketing_campaigns(id) ON DELETE CASCADE;
      END IF;
    END $$
  `);

  await runStatement(`
    ALTER TABLE marketing_forms
      ADD COLUMN IF NOT EXISTS campaign_id BIGINT,
      ADD COLUMN IF NOT EXISTS form_name text,
      ADD COLUMN IF NOT EXISTS fields jsonb DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS submissions integer DEFAULT 0,
      ADD COLUMN IF NOT EXISTS conversion_rate numeric(6,2) DEFAULT 0
  `);

  await runStatement(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'marketing_forms' AND column_name = 'campaignId'
      ) THEN
        EXECUTE 'UPDATE marketing_forms SET campaign_id = COALESCE(campaign_id, "campaignId")';
      END IF;
    END $$
  `);

  await runStatement(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'marketing_forms_campaign_id_fkey'
      ) THEN
        ALTER TABLE marketing_forms
          ADD CONSTRAINT marketing_forms_campaign_id_fkey
          FOREIGN KEY (campaign_id) REFERENCES marketing_campaigns(id) ON DELETE CASCADE;
      END IF;
    END $$
  `);

  await runStatement(`
    CREATE TABLE IF NOT EXISTS marketing_campaign_tasks (
      id BIGSERIAL PRIMARY KEY,
      campaign_id BIGINT REFERENCES marketing_campaigns(id) ON DELETE CASCADE,
      task_name text NOT NULL,
      assigned_to text,
      due_date date,
      status text DEFAULT 'Pending',
      created_at timestamptz NOT NULL DEFAULT NOW(),
      updated_at timestamptz NOT NULL DEFAULT NOW()
    )
  `);

  await runStatement(`
    CREATE TABLE IF NOT EXISTS marketing_campaign_analytics (
      id BIGSERIAL PRIMARY KEY,
      campaign_id BIGINT UNIQUE REFERENCES marketing_campaigns(id) ON DELETE CASCADE,
      leads integer DEFAULT 0,
      opportunities integer DEFAULT 0,
      revenue numeric(14,2) DEFAULT 0,
      email_opens integer DEFAULT 0,
      email_clicks integer DEFAULT 0,
      landing_page_visits integer DEFAULT 0,
      demo_requests integer DEFAULT 0,
      conversion_rate numeric(6,2) DEFAULT 0,
      cost_per_lead numeric(10,2) DEFAULT 0,
      roi numeric(8,2) DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT NOW(),
      updated_at timestamptz NOT NULL DEFAULT NOW()
    )
  `);

  await runStatement(`
    CREATE TABLE IF NOT EXISTS marketing_campaign_activities (
      id BIGSERIAL PRIMARY KEY,
      campaign_id BIGINT REFERENCES marketing_campaigns(id) ON DELETE CASCADE,
      activity_type text NOT NULL,
      details text,
      activity_date timestamptz NOT NULL DEFAULT NOW(),
      created_at timestamptz NOT NULL DEFAULT NOW()
    )
  `);

  await runStatement(`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'marketing_email_templates' AND column_name = 'campaign_id') THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_marketing_email_templates_campaign_id ON marketing_email_templates(campaign_id)';
      END IF;
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'marketing_sms_templates' AND column_name = 'campaign_id') THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_marketing_sms_templates_campaign_id ON marketing_sms_templates(campaign_id)';
      END IF;
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'marketing_social_posts' AND column_name = 'campaign_id') THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_marketing_social_posts_campaign_id ON marketing_social_posts(campaign_id)';
      END IF;
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'marketing_landing_pages' AND column_name = 'campaign_id') THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_marketing_landing_pages_campaign_id ON marketing_landing_pages(campaign_id)';
      ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'marketing_landing_pages' AND column_name = 'campaignId') THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_marketing_landing_pages_campaignid ON marketing_landing_pages("campaignId")';
      END IF;
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'marketing_forms' AND column_name = 'campaign_id') THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_marketing_forms_campaign_id ON marketing_forms(campaign_id)';
      ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'marketing_forms' AND column_name = 'campaignId') THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_marketing_forms_campaignid ON marketing_forms("campaignId")';
      END IF;
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'marketing_campaign_tasks' AND column_name = 'campaign_id') THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_marketing_campaign_tasks_campaign_id ON marketing_campaign_tasks(campaign_id)';
      END IF;
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'marketing_campaign_activities' AND column_name = 'campaign_id') THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_marketing_campaign_activities_campaign_id ON marketing_campaign_activities(campaign_id)';
      END IF;
    END $$
  `);

  await ensureDefaultShowcaseCampaign();

  bootstrapped = true;
}

export async function recordCampaignActivity(campaignId: number, activityType: string, details: string): Promise<void> {
  await ensureCampaignModuleTables();
  await runStatement(
    `INSERT INTO marketing_campaign_activities (campaign_id, activity_type, details, activity_date) VALUES (?, ?, ?, NOW())`,
    [campaignId, activityType, details]
  );
}

export async function ensureCampaignAnalyticsRow(campaignId: number): Promise<void> {
  await ensureCampaignModuleTables();
  const row = await queryOne<{ id: number }>('SELECT id FROM marketing_campaign_analytics WHERE campaign_id = ?', [campaignId]);
  if (!row) {
    await runStatement('INSERT INTO marketing_campaign_analytics (campaign_id) VALUES (?)', [campaignId]);
  }
}

export async function getCampaignTimeline(campaignId: number): Promise<Array<Record<string, unknown>>> {
  await ensureCampaignModuleTables();
  return queryAll(
    `SELECT id, campaign_id, activity_type, details, activity_date, created_at
     FROM marketing_campaign_activities
     WHERE campaign_id = ?
     ORDER BY activity_date DESC, id DESC`,
    [campaignId]
  );
}
