import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { queryOne } from '@/lib/db-client';
import { generateResearchAnswer } from '@/lib/openai';

type Body = {
  leadId?: number;
};

type LeadRow = {
  id: number;
  company_name: string;
  location: string | null;
  website: string | null;
  sic_label: string | null;
  notes: string | null;
  contact_name: string | null;
  linkedin_url: string | null;
};

type Fields = {
  decision_maker_role: string | null;
  contact_name: string | null;
  linkedin_profile_url: string | null;
  linkedin_search_url: string | null;
  connection_message: string | null;
  follow_up_message: string | null;
};

function extractJsonBlock(text: string): Record<string, unknown> | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function cleanString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || /^(n\/?a|unknown|none|null|not found)$/i.test(trimmed)) return null;
  return trimmed;
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Body;
  const leadId = Number(body.leadId);
  if (!Number.isFinite(leadId) || leadId <= 0) {
    return NextResponse.json({ error: 'Valid leadId is required.' }, { status: 400 });
  }

  const lead = await queryOne<LeadRow>(
    `SELECT id, company_name, location, website, sic_label, notes, contact_name, linkedin_url
     FROM leads
     WHERE id = ?`,
    [leadId]
  );

  if (!lead) return NextResponse.json({ error: 'Lead not found.' }, { status: 404 });

  const systemPrompt = [
    'You are a UK B2B LinkedIn prospecting assistant.',
    'Find the most likely decision-maker contact and draft outreach messages.',
    'Never invent facts. If unknown, return null for that field.',
    'Use concise, practical output suitable for sales outreach.'
  ].join(' ');

  const userPrompt = [
    `Company: ${lead.company_name}`,
    lead.location ? `Area: ${lead.location}` : '',
    lead.website ? `Website: ${lead.website}` : '',
    lead.sic_label ? `Business type: ${lead.sic_label}` : '',
    lead.notes ? `Internal notes: ${lead.notes}` : '',
    '',
    'Return 2 parts:',
    '1) short plain-text summary (max 6 sentences)',
    '2) JSON object in a ```json block with exact keys:',
    '{',
    '  "decision_maker_role": string|null,',
    '  "contact_name": string|null,',
    '  "linkedin_profile_url": string|null,',
    '  "linkedin_search_url": string|null,',
    '  "connection_message": string|null,',
    '  "follow_up_message": string|null',
    '}',
    '',
    'Connection message must be <= 280 characters and friendly.',
    'Follow-up message must be <= 450 characters and ask for a short meeting.'
  ].filter(Boolean).join('\n');

  try {
    const { text, usedWebSearch } = await generateResearchAnswer(systemPrompt, userPrompt, { maxTokens: 1400 });
    const json = extractJsonBlock(text);

    const fields: Fields = {
      decision_maker_role: cleanString(json?.decision_maker_role),
      contact_name: cleanString(json?.contact_name),
      linkedin_profile_url: cleanString(json?.linkedin_profile_url),
      linkedin_search_url: cleanString(json?.linkedin_search_url),
      connection_message: cleanString(json?.connection_message),
      follow_up_message: cleanString(json?.follow_up_message),
    };

    const answer = text.replace(/```(?:json)?\s*[\s\S]*?```/i, '').trim() || text.trim();

    return NextResponse.json({
      leadId,
      company: lead.company_name,
      answer,
      fields,
      usedWebSearch,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'LinkedIn AI assist failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
