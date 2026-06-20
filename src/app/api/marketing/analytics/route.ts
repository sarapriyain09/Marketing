import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { queryAll, queryOne } from '@/lib/db-client';

type TotalsRow = {
  campaign_roi: number | null;
  leads_generated: number | null;
  cost_per_lead: number | null;
  open_rate: number | null;
  click_rate: number | null;
  conversion_rate: number | null;
  revenue_generated: number | null;
};

type CountRow = { c: number };

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const campaignsByStatus = await queryAll(`
    SELECT status, COUNT(*) AS count
    FROM marketing_campaigns
    GROUP BY status
    ORDER BY count DESC
  `) as Array<{ status: string; count: number }>;

  const campaignsByType = await queryAll(`
    SELECT type, COUNT(*) AS count
    FROM marketing_campaigns
    GROUP BY type
    ORDER BY count DESC
  `) as Array<{ type: string; count: number }>;

  const totals = await queryOne(`
    SELECT
      AVG(campaign_roi) AS campaign_roi,
      SUM(leads_generated) AS leads_generated,
      AVG(cost_per_lead) AS cost_per_lead,
      AVG(open_rate) AS open_rate,
      AVG(click_rate) AS click_rate,
      AVG(conversion_rate) AS conversion_rate,
      SUM(revenue_generated) AS revenue_generated
    FROM marketing_analytics
  `) as TotalsRow | undefined;

  const totalCampaigns = (await queryOne('SELECT COUNT(*) AS c FROM marketing_campaigns') as CountRow).c;
  const activeCampaigns = (await queryOne("SELECT COUNT(*) AS c FROM marketing_campaigns WHERE status = 'active'") as CountRow).c;

  const marketingLeads = (await queryOne(`
    SELECT COUNT(*) AS c
    FROM leads
    WHERE source IN ('linkedin', 'website', 'google', 'referral', 'manual', 'other')
  `) as CountRow).c;

  return NextResponse.json({
    totalCampaigns,
    activeCampaigns,
    marketingLeads,
    campaignRoi: Number(totals?.campaign_roi ?? 0),
    leadsGenerated: Number(totals?.leads_generated ?? 0),
    costPerLead: Number(totals?.cost_per_lead ?? 0),
    openRate: Number(totals?.open_rate ?? 0),
    clickRate: Number(totals?.click_rate ?? 0),
    conversionRate: Number(totals?.conversion_rate ?? 0),
    revenueGenerated: Number(totals?.revenue_generated ?? 0),
    campaignsByStatus,
    campaignsByType,
  });
}
