import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { queryAll, queryOne, runStatement } from '@/lib/db-client';

type CampaignType = 'linkedin' | 'email' | 'sms' | 'multi-channel';
type CampaignStatus = 'draft' | 'active' | 'paused' | 'completed';

type MarketingCampaignRow = {
  id: number;
  campaign_name: string;
  type: CampaignType;
  start_date: string | null;
  end_date: string | null;
  status: CampaignStatus;
  owner_user_id: number | null;
  owner_name: string | null;
  budget: number | null;
  target_audience: string | null;
  leads_generated: number;
  open_rate: number;
  click_rate: number;
  conversion_rate: number;
  created_at: string;
  updated_at: string;
};

const ALLOWED_TYPES: CampaignType[] = ['linkedin', 'email', 'sms', 'multi-channel'];
const ALLOWED_STATUS: CampaignStatus[] = ['draft', 'active', 'paused', 'completed'];

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  const type = searchParams.get('type');
  const search = searchParams.get('search');

  let sql = `
    SELECT mc.*, u.name AS owner_name
    FROM marketing_campaigns mc
    LEFT JOIN users u ON u.id = mc.owner_user_id
    WHERE 1 = 1
  `;
  const params: Array<string | number> = [];

  if (status && ALLOWED_STATUS.includes(status as CampaignStatus)) {
    sql += ' AND mc.status = ?';
    params.push(status);
  }
  if (type && ALLOWED_TYPES.includes(type as CampaignType)) {
    sql += ' AND mc.type = ?';
    params.push(type);
  }
  if (search?.trim()) {
    const q = `%${search.trim()}%`;
    sql += ' AND (mc.campaign_name LIKE ? OR COALESCE(mc.target_audience, \'\') LIKE ?)';
    params.push(q, q);
  }

  sql += ' ORDER BY mc.created_at DESC';
  const rows = await queryAll(sql, params) as MarketingCampaignRow[];
  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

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

  const ownerEmail = session.user?.email ?? '';
  const owner = await queryOne('SELECT id FROM users WHERE email = ?', [ownerEmail]) as { id: number } | undefined;

  const result = await runStatement(`
    INSERT INTO marketing_campaigns
      (campaign_name, type, start_date, end_date, status, owner_user_id, budget, target_audience,
       leads_generated, open_rate, click_rate, conversion_rate, updated_at)
    VALUES
      (@campaign_name, @type, @start_date, @end_date, @status, @owner_user_id, @budget, @target_audience,
       @leads_generated, @open_rate, @click_rate, @conversion_rate, datetime('now'))
  `, {
    campaign_name: campaignName,
    type,
    start_date: body.start_date ?? null,
    end_date: body.end_date ?? null,
    status,
    owner_user_id: body.owner_user_id ?? owner?.id ?? null,
    budget: typeof body.budget === 'number' ? body.budget : null,
    target_audience: body.target_audience?.trim() || null,
    leads_generated: typeof body.leads_generated === 'number' ? body.leads_generated : 0,
    open_rate: typeof body.open_rate === 'number' ? body.open_rate : 0,
    click_rate: typeof body.click_rate === 'number' ? body.click_rate : 0,
    conversion_rate: typeof body.conversion_rate === 'number' ? body.conversion_rate : 0,
  });

  const inserted = await queryOne(`
    SELECT mc.*, u.name AS owner_name
    FROM marketing_campaigns mc
    LEFT JOIN users u ON u.id = mc.owner_user_id
    WHERE mc.id = ?
  `, [Number(result.lastInsertId)]) as MarketingCampaignRow | undefined;

  if (!inserted) {
    return NextResponse.json({ error: 'Campaign creation failed' }, { status: 500 });
  }

  return NextResponse.json(inserted, { status: 201 });
}
