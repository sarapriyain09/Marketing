import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { getDb } from '@/lib/db';

type FormSubmitBody = {
  form_id?: number;
  source?: string;
  company_name?: string;
  website?: string;
  country?: string;
  name?: string;
  email?: string;
  phone?: string;
  message?: string;
  campaign_id?: number;
};

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const body = (await req.json()) as FormSubmitBody;
  const companyName = body.company_name?.trim();
  const contactName = body.name?.trim();

  if (!companyName || !contactName) {
    return NextResponse.json({ error: 'company_name and name are required' }, { status: 400 });
  }

  const db = getDb();

  const leadInsert = db.prepare(`
    INSERT INTO leads
      (company_name, website, source, status, stage, location, notes, created_at, updated_at)
    VALUES
      (?, ?, ?, 'new', 'lead', ?, ?, datetime('now'), datetime('now'))
  `).run(
    companyName,
    body.website?.trim() || null,
    body.source?.trim() || 'website',
    body.country?.trim() || null,
    body.message?.trim() || null
  );

  const leadId = Number(leadInsert.lastInsertRowid);

  const contactInsert = db.prepare(`
    INSERT INTO contacts
      (lead_id, name, email, phone, company, status, is_primary, created_at)
    VALUES
      (?, ?, ?, ?, ?, 'Pending', 1, datetime('now'))
  `).run(
    leadId,
    contactName,
    body.email?.trim() || null,
    body.phone?.trim() || null,
    companyName
  );

  const contactId = Number(contactInsert.lastInsertRowid);

  db.prepare(`
    INSERT INTO activities
      (contact_id, lead_id, campaign_id, activity_type, notes, created_at)
    VALUES
      (?, ?, ?, 'form_submission', ?, datetime('now'))
  `).run(
    contactId,
    leadId,
    body.campaign_id ?? null,
    body.message?.trim() || `Form submission captured from form ${body.form_id ?? 'unknown'}`
  );

  return NextResponse.json({
    ok: true,
    lead_id: leadId,
    contact_id: contactId,
    activity_created: true,
  }, { status: 201 });
}
