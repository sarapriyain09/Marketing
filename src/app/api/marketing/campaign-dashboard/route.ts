import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { queryOne } from '@/lib/db-client';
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

  return NextResponse.json({
    total_campaigns: Number(row?.total_campaigns ?? 0),
    active_campaigns: Number(row?.active_campaigns ?? 0),
    leads_generated: Number(row?.leads_generated ?? 0),
    email_open_rate: Number(row?.email_open_rate ?? 0),
    sms_sent: Number(row?.sms_sent ?? 0),
    landing_page_visits: Number(row?.landing_page_visits ?? 0),
    demo_requests: Number(row?.demo_requests ?? 0),
    conversion_rate: Number(row?.conversion_rate ?? 0),
  });
}
