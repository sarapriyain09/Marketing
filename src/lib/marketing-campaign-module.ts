import { queryAll, queryOne, runStatement } from '@/lib/db-client';

export const CAMPAIGN_STAGES = ['Draft', 'Planned', 'Active', 'Completed', 'Cancelled'] as const;
export const CAMPAIGN_TYPES = ['Product Launch', 'Awareness', 'Lead Generation', 'Retention', 'Webinar', 'Event', 'Nurture', 'Other'] as const;

export const ASSET_TYPES = ['email', 'sms', 'social', 'landing', 'form', 'task'] as const;

export type CampaignStage = (typeof CAMPAIGN_STAGES)[number];
export type CampaignType = (typeof CAMPAIGN_TYPES)[number];
export type AssetType = (typeof ASSET_TYPES)[number];

let bootstrapped = false;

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
