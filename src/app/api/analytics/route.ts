import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { queryAll, queryOne } from '@/lib/db-client';

function ratio(numerator: number, denominator: number) {
  if (!denominator) return 0;
  return Math.round((numerator / denominator) * 10000) / 100;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  // Canonical ActivityType enum no longer contains legacy LinkedIn event labels.
  // Keep response shape stable with zeroed funnel values until event mapping is finalized.
  const connectionsSent = 0;
  const accepted = 0;
  const replied = 0;
  const meetingsBooked = 0;

  const platformPublishing = await queryAll(`
    SELECT platform,
      COUNT(*) as total,
      SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) as published,
      SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END) as scheduled
    FROM content_posts
    GROUP BY platform
    ORDER BY platform ASC
  `);

  const campaignPerformance = await queryAll<{
    id: number;
    campaign_name: string;
    connections_sent: number;
    accepted: number;
    replied: number;
    meetings: number;
  }>(`
    SELECT c.id, c.campaign_name,
      0 as connections_sent,
      0 as accepted,
      0 as replied,
      0 as meetings
    FROM campaigns c
    GROUP BY c.id
    ORDER BY c.created_at DESC
  `);

  const campaigns = campaignPerformance.map((row) => ({
    ...row,
    acceptance_rate: ratio(row.accepted ?? 0, row.connections_sent ?? 0),
    reply_rate: ratio(row.replied ?? 0, row.accepted ?? 0),
    meeting_rate: ratio(row.meetings ?? 0, row.replied ?? 0),
  }));

  return NextResponse.json({
    linkedin: {
      connections_sent: connectionsSent,
      accepted,
      replied,
      meetings_booked: meetingsBooked,
      acceptance_rate: ratio(accepted, connectionsSent),
      reply_rate: ratio(replied, accepted),
      meeting_rate: ratio(meetingsBooked, replied),
    },
    campaigns,
    publishing: platformPublishing,
  });
}
