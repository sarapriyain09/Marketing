#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const envPath = path.join(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx <= 0) continue;
    const key = trimmed.slice(0, idx).trim();
    let value = trimmed.slice(idx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!connectionString) {
  console.error('DATABASE_URL or POSTGRES_URL is required');
  process.exit(1);
}

const CAMPAIGN_NAME = 'Velynxia AI Media Launch';

const rows = [
  ['Day 1', 'Introducing Velynxia AI Media Suite', 'Launch Announcement', 'Planned'],
  ['Day 2', 'Why Content Creation Takes So Much Time', 'Educational Post', 'Planned'],
  ['Day 3', 'The Problem We Are Solving', 'Educational Post', 'Planned'],
  ['Day 4', 'Meet Script Studio', 'Product Demo', 'Planned'],
  ['Day 5', 'Building a SaaS While Working Full Time', 'Founder Story', 'Planned'],
  ['Day 6', 'Behind The Scenes of Velynxia', 'Founder Journey', 'Planned'],
  ['Day 7', 'Week 1 Reflection', 'Founder Update', 'Planned'],
  ['Day 8', 'Meet Voice Studio', 'Product Demo', 'Planned'],
  ['Day 9', 'How AI Can Help SMEs', 'Educational Post', 'Planned'],
  ['Day 10', 'Meet Presentation Studio', 'Product Demo', 'Planned'],
  ['Day 11', 'The Future of Business Content', 'Thought Leadership', 'Planned'],
  ['Day 12', 'Meet Podcast Studio', 'Product Demo', 'Planned'],
  ['Day 13', 'Meet Subtitle Studio', 'Product Demo', 'Planned'],
  ['Day 14', 'Week 2 Product Recap', 'Product Summary', 'Planned'],
  ['Day 15', 'A Day in the Life of a Founder', 'Founder Story', 'Planned'],
  ['Day 16', 'Meet Video Studio', 'Product Demo', 'Planned'],
  ['Day 17', 'How We Created Our Launch Content', 'Case Study', 'Planned'],
  ['Day 18', 'Biggest Marketing Challenge for SMEs', 'Educational Post', 'Planned'],
  ['Day 19', '5 Ways AI Saves Marketing Time', 'Educational List', 'Planned'],
  ['Day 20', 'Meet Background Music Studio', 'Product Demo', 'Planned'],
  ['Day 21', 'Week 3 Reflection', 'Founder Update', 'Planned'],
  ['Day 22', 'Avatar Studio Preview', 'Product Preview', 'Planned'],
  ['Day 23', 'How AI Media Helps Consultants', 'Industry Use Case', 'Planned'],
  ['Day 24', 'How AI Media Helps Engineering Companies', 'Industry Use Case', 'Planned'],
  ['Day 25', 'Why We Built Velynxia', 'Founder Story', 'Planned'],
  ['Day 26', 'Customer Growth + AI Content', 'Thought Leadership', 'Planned'],
  ['Day 27', 'Velynxia Roadmap 2026', 'Product Roadmap', 'Planned'],
  ['Day 28', 'Common Questions About AI Media', 'FAQ Post', 'Planned'],
  ['Day 29', 'Launch Results & Lessons Learned', 'Case Study', 'Planned'],
  ['Day 30', 'Official AI Media Launch', 'Launch Announcement', 'Planned'],
];

async function main() {
  let client = new Client({ connectionString, ssl: false });
  try {
    await client.connect();
  } catch (_firstErr) {
    client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });
    await client.connect();
  }

  let campaign;
  try {
    campaign = await client.query(
      'SELECT id, campaign_name FROM marketing_campaigns WHERE lower(campaign_name) = lower($1) ORDER BY id DESC LIMIT 1',
      [CAMPAIGN_NAME]
    );
  } catch (_err) {
    campaign = await client.query(
      'SELECT id, name AS campaign_name FROM marketing_campaigns WHERE lower(name) = lower($1) ORDER BY id DESC LIMIT 1',
      [CAMPAIGN_NAME]
    );
  }

  if (!campaign.rowCount) {
    throw new Error(`Campaign not found: ${CAMPAIGN_NAME}`);
  }

  const campaignId = Number(campaign.rows[0].id);

  await client.query('BEGIN');
  const del = await client.query(
    'DELETE FROM marketing_social_posts WHERE campaign_id = $1 AND lower(platform) = lower($2)',
    [campaignId, 'LinkedIn']
  );

  for (const [day, topic, contentType, status] of rows) {
    const postTitle = `${day} - ${topic}`;
    const postContent = `${topic}\n\nContent Type: ${contentType}`;
    await client.query(
      `INSERT INTO marketing_social_posts
        (campaign_id, post_title, platform, post_content, status, scheduled_date, published_date, engagement, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, NULL, NULL, 0, NOW(), NOW())`,
      [campaignId, postTitle, 'LinkedIn', postContent, status]
    );
  }

  await client.query('COMMIT');

  const countRes = await client.query(
    'SELECT COUNT(*)::int AS count FROM marketing_social_posts WHERE campaign_id = $1 AND lower(platform) = lower($2)',
    [campaignId, 'LinkedIn']
  );

  console.log(
    JSON.stringify(
      {
        campaignId,
        campaignName: campaign.rows[0].campaign_name,
        deleted: Number(del.rowCount || 0),
        inserted: rows.length,
        linkedinCount: Number(countRes.rows[0].count || 0),
      },
      null,
      2
    )
  );

  await client.end();
}

main().catch(async (err) => {
  console.error(err);
  process.exit(1);
});
