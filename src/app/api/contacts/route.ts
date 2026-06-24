import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { queryAll, queryOne, runStatement } from '@/lib/db-client';
import type { Contact } from '@/lib/types';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  const campaignId = searchParams.get('campaign_id');
  const industry = searchParams.get('industry');
  const country = searchParams.get('country');
  const search = searchParams.get('search');

  let sql = `
    SELECT c.*, co.name AS company_name, NULL::text AS campaign_name
    FROM contacts c
    LEFT JOIN companies co ON c."companyId" = co.id
    WHERE 1=1
  `;

  const params: (string | number)[] = [];
  if (status) {
    sql += ' AND c.status = ?';
    params.push(status);
  }
  if (campaignId) {
    // Legacy filter retained for compatibility; current contacts schema has no campaign link.
    sql += ' AND 1=1';
  }
  if (industry) {
    sql += ' AND c.industry = ?';
    params.push(industry);
  }
  if (country) {
    sql += ' AND c.country = ?';
    params.push(country);
  }
  if (search) {
    sql += ' AND (c.name LIKE ? OR c.email LIKE ? OR co.name LIKE ?)';
    const q = `%${search}%`;
    params.push(q, q, q);
  }

  sql += ' ORDER BY c.created_at DESC';

  const contacts = await queryAll(sql, params);
  return NextResponse.json(contacts);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

  const body = await req.json() as Partial<Contact>;

  if (!body.name?.trim()) {
    return NextResponse.json({ error: 'name is required' }, { status: 400 });
  }

  const payload = body as Partial<Contact> & { company_id?: number | null };

  const result = await runStatement(`
    INSERT INTO contacts
      (name, email, phone, "jobTitle", "companyId", "createdAt", "updatedAt")
    VALUES
      (@name, @email, @phone, @jobTitle, @companyId, now(), now())
  `, {
    name: body.name.trim(),
    email: body.email ?? null,
    phone: body.phone ?? null,
    jobTitle: body.role ?? body.job_title ?? null,
    companyId: payload.company_id ?? null,
  });

  const contact = await queryOne('SELECT * FROM contacts WHERE id = ?', [Number(result.lastInsertId)]);
  return NextResponse.json(contact, { status: 201 });
}
