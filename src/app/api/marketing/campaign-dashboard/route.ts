import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { queryAll, queryOne } from '@/lib/db-client';
import { ensureCampaignModuleTables } from '@/lib/marketing-campaign-module';

type DashboardRow = {
  total_campaigns: number;
  active_campaigns: number;
  leads_generated: number;
  email_open_rate: number;
  sms_sent: number;
  landing_page_visits: number;
  demo_requests: number;
  conversion_rate: number;
};

type CampaignSummaryRow = {
  id: number;
  campaign_name: string;
  status: string;
  stage: string;
  linkedin_posts: number;
  social_posts: number;
  blog_posts: number;
  youtube_posts: number;
  tasks_total: number;
  tasks_completed: number;
};

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  await ensureCampaignModuleTables();

  const row = await queryOne<DashboardRow>(`
    SELECT
      (SELECT COUNT(*) FROM marketing_campaigns) AS total_campaigns,
      (SELECT COUNT(*) FROM marketing_campaigns WHERE status = 'ACTIVE') AS active_campaigns,
      COALESCE((SELECT SUM(leads) FROM marketing_campaign_analytics), 0) AS leads_generated,
      COALESCE((SELECT ROUND(AVG(CASE WHEN leads > 0 THEN (email_opens::numeric / leads::numeric) * 100 ELSE 0 END), 2) FROM marketing_campaign_analytics), 0) AS email_open_rate,
      COALESCE((SELECT SUM(sent_count) FROM marketing_sms_templates), 0) AS sms_sent,
      COALESCE((SELECT SUM(landing_page_visits) FROM marketing_campaign_analytics), 0) AS landing_page_visits,
      COALESCE((SELECT SUM(demo_requests) FROM marketing_campaign_analytics), 0) AS demo_requests,
      COALESCE((SELECT ROUND(AVG(conversion_rate), 2) FROM marketing_campaign_analytics), 0) AS conversion_rate
  `);

  const campaignSummaries = await queryAll<CampaignSummaryRow>(`
    WITH campaign_summary AS (
      SELECT
        mc.id,
        mc.name AS campaign_name,
        COALESCE(mc.status, 'DRAFT') AS status,
        COALESCE(mc.stage, 'Draft') AS stage,
        (SELECT COUNT(*) FROM marketing_social_posts msp WHERE msp.campaign_id = mc.id AND lower(COALESCE(msp.platform, '')) = 'linkedin') AS linkedin_posts,
        (SELECT COUNT(*) FROM marketing_social_posts msp WHERE msp.campaign_id = mc.id AND lower(COALESCE(msp.platform, '')) IN ('facebook', 'instagram', 'x', 'twitter')) AS social_posts,
        (SELECT COUNT(*) FROM marketing_social_posts msp WHERE msp.campaign_id = mc.id AND lower(COALESCE(msp.platform, '')) = 'blog') AS blog_posts,
        (SELECT COUNT(*) FROM marketing_social_posts msp WHERE msp.campaign_id = mc.id AND lower(COALESCE(msp.platform, '')) = 'youtube') AS youtube_posts,
        (SELECT COUNT(*) FROM marketing_campaign_tasks mct WHERE mct.campaign_id = mc.id) AS tasks_total,
        (SELECT COUNT(*) FROM marketing_campaign_tasks mct WHERE mct.campaign_id = mc.id AND lower(COALESCE(mct.status, '')) = 'completed') AS tasks_completed,
        mc."updatedAt" AS updated_at
      FROM marketing_campaigns mc
    )
    SELECT *
    FROM campaign_summary
    ORDER BY updated_at DESC, id DESC
    LIMIT 20
  `);

  const summaries = Array.isArray(campaignSummaries) ? campaignSummaries : [];

  return NextResponse.json({
    total_campaigns: Number(row?.total_campaigns ?? 0),
    active_campaigns: Number(row?.active_campaigns ?? 0),
    leads_generated: Number(row?.leads_generated ?? 0),
    email_open_rate: Number(row?.email_open_rate ?? 0),
    sms_sent: Number(row?.sms_sent ?? 0),
    landing_page_visits: Number(row?.landing_page_visits ?? 0),
    demo_requests: Number(row?.demo_requests ?? 0),
    conversion_rate: Number(row?.conversion_rate ?? 0),
    campaign_summaries: summaries.map((item) => ({
      id: Number(item.id ?? 0),
      campaign_name: String(item.campaign_name ?? ''),
      status: String(item.status ?? 'DRAFT'),
      stage: String(item.stage ?? 'Draft'),
      linkedin_posts: Number(item.linkedin_posts ?? 0),
      social_posts: Number(item.social_posts ?? 0),
      blog_posts: Number(item.blog_posts ?? 0),
      youtube_posts: Number(item.youtube_posts ?? 0),
      tasks_total: Number(item.tasks_total ?? 0),
      tasks_completed: Number(item.tasks_completed ?? 0),
    })),
  });
}
