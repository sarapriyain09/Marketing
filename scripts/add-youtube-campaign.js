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
    if (!(key in process.env)) process.env[key] = value;
  }
}

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!connectionString) {
  console.error('DATABASE_URL or POSTGRES_URL is required');
  process.exit(1);
}

const CAMPAIGN_NAME = 'Velynxia AI Media Launch';

const videos = [
  { title: 'Video 1 - Introducing Velynxia AI Media Suite', topics: ['Why I built it', 'Problem it solves', 'Studio overview'], cta: 'Book Demo' },
  { title: 'Video 2 - Script Studio Demo', topics: ['Generate LinkedIn posts', 'Generate marketing content', 'Generate sales scripts'], cta: 'Book Demo' },
  { title: 'Video 3 - Voice Studio Demo', topics: ['Create voiceovers', 'Use cases', 'Workflow'], cta: 'Book Demo' },
  { title: 'Video 4 - Video Studio Demo', topics: ['Script to video', 'Voiceover integration', 'Background music'], cta: 'Book Demo' },
  { title: 'Video 5 - Building Velynxia While Working Full Time', topics: ['Founder journey', 'Time management', 'Execution system'], cta: 'Book Demo' },
  { title: 'Video 6 - Why I Moved from Splendid to Velynxia', topics: ['Vision shift', 'Market opportunity', 'Product focus'], cta: 'Book Demo' },
  { title: 'Video 7 - Running SaaS on Raspberry Pi 5', topics: ['Architecture', 'Deployment setup', 'Lessons learned'], cta: 'Book Demo' },
  { title: 'Video 8 - How I Built CRM + Sales + Marketing', topics: ['Platform modules', 'Automation workflow', 'Business outcomes'], cta: 'Book Demo' },
  { title: 'Video 9 - How SMEs Can Use AI Media', topics: ['Use cases', 'ROI examples', 'Implementation tips'], cta: 'Book Demo' },
  { title: 'Video 10 - How Consultants Can Create Content Faster', topics: ['Speed workflow', 'Repurposing process', 'Client value'], cta: 'Book Demo' },
  { title: 'Video 11 - AI Marketing for Small Businesses', topics: ['Channel strategy', 'Campaign execution', 'Measurement'], cta: 'Book Demo' },
  { title: 'Video 12 - Velynxia Product Roadmap', topics: ['Roadmap themes', 'Upcoming studios', 'Customer impact'], cta: 'Book Demo' },
];

const shorts = [
  'Short 1 - Script Studio in 30 Seconds',
  'Short 2 - Voice Studio Demo',
  'Short 3 - AI Presentation Creation',
  'Short 4 - AI Video Creation',
  'Short 5 - Avatar Studio Preview',
  'Short 6 - Subtitle Studio Quick Demo',
  'Short 7 - Background Music Studio Preview',
  'Short 8 - Founder Journey Highlight',
  'Short 9 - Raspberry Pi 5 Hosting Tip',
  'Short 10 - LinkedIn Content in 30 Seconds',
  'Short 11 - AI Media for SMEs',
  'Short 12 - Product Roadmap Teaser',
];

function toIsoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function connectClient() {
  let client = new Client({ connectionString, ssl: false });
  try {
    await client.connect();
    return client;
  } catch (_e) {
    client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });
    await client.connect();
    return client;
  }
}

async function findCampaign(client) {
  try {
    return await client.query(
      'SELECT id, campaign_name FROM marketing_campaigns WHERE lower(campaign_name) = lower($1) ORDER BY id DESC LIMIT 1',
      [CAMPAIGN_NAME]
    );
  } catch (_e) {
    return await client.query(
      'SELECT id, name AS campaign_name FROM marketing_campaigns WHERE lower(name) = lower($1) ORDER BY id DESC LIMIT 1',
      [CAMPAIGN_NAME]
    );
  }
}

async function main() {
  const client = await connectClient();
  const campaign = await findCampaign(client);
  if (!campaign.rowCount) throw new Error(`Campaign not found: ${CAMPAIGN_NAME}`);
  const campaignId = Number(campaign.rows[0].id);

  const startDate = new Date();

  await client.query('BEGIN');

  const del = await client.query(
    "DELETE FROM marketing_social_posts WHERE campaign_id = $1 AND lower(platform) = 'youtube'",
    [campaignId]
  );

  let offsetWeeks = 0;
  for (const video of videos) {
    const scheduled = new Date(startDate);
    scheduled.setDate(startDate.getDate() + offsetWeeks * 7);
    const content = `Content Type: YouTube Video\nTopics: ${video.topics.join(' | ')}\nCTA: ${video.cta}`;
    await client.query(
      `INSERT INTO marketing_social_posts
        (campaign_id, post_title, platform, post_content, status, scheduled_date, published_date, engagement, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, NULL, 0, NOW(), NOW())`,
      [campaignId, video.title, 'YouTube', content, 'Planned', toIsoDate(scheduled)]
    );
    offsetWeeks += 1;
  }

  offsetWeeks = 0;
  for (const shortTitle of shorts) {
    const scheduled = new Date(startDate);
    scheduled.setDate(startDate.getDate() + offsetWeeks * 7 + 3);
    const content = 'Content Type: YouTube Short\nLength: 15-60 seconds\nCTA: Subscribe and Book Demo';
    await client.query(
      `INSERT INTO marketing_social_posts
        (campaign_id, post_title, platform, post_content, status, scheduled_date, published_date, engagement, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, NULL, 0, NOW(), NOW())`,
      [campaignId, shortTitle, 'YouTube', content, 'Planned', toIsoDate(scheduled)]
    );
    offsetWeeks += 1;
  }

  await client.query('COMMIT');

  const summary = await client.query(
    `SELECT platform, COUNT(*)::int AS count
     FROM marketing_social_posts
     WHERE campaign_id = $1 AND lower(platform) IN ('youtube','linkedin','facebook','instagram')
     GROUP BY platform
     ORDER BY platform`,
    [campaignId]
  );

  console.log(JSON.stringify({
    campaignId,
    campaignName: campaign.rows[0].campaign_name,
    deletedYouTube: Number(del.rowCount || 0),
    insertedVideos: videos.length,
    insertedShorts: shorts.length,
    socialByPlatform: summary.rows,
  }, null, 2));

  await client.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
