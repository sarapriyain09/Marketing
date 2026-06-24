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

const posts = [
  { platform: 'Facebook', title: 'Introducing Velynxia AI Media Suite', cta: 'Learn More', status: 'Planned' },
  { platform: 'Instagram', title: 'Welcome to Velynxia AI Media', cta: 'Follow Us', status: 'Planned' },
  { platform: 'Facebook', title: 'Why Businesses Need AI Content Creation', cta: 'Learn More', status: 'Planned' },
  { platform: 'Instagram', title: 'Behind the Scenes Building AI Media', cta: 'Follow Journey', status: 'Planned' },
  { platform: 'Facebook', title: 'Meet Script Studio', cta: 'Book Demo', status: 'Planned' },
  { platform: 'Instagram', title: 'Script Studio Feature Spotlight', cta: 'Learn More', status: 'Planned' },
  { platform: 'Facebook', title: 'Meet Voice Studio', cta: 'Book Demo', status: 'Planned' },
  { platform: 'Instagram', title: 'AI Voice Demo Reel', cta: 'Watch Demo', status: 'Planned' },
  { platform: 'Facebook', title: 'Create Content Faster with AI', cta: 'Learn More', status: 'Planned' },
  { platform: 'Instagram', title: 'Productivity Tip for Content Creators', cta: 'Save Post', status: 'Planned' },
  { platform: 'Facebook', title: 'Meet Presentation Studio', cta: 'Book Demo', status: 'Planned' },
  { platform: 'Instagram', title: 'AI Presentation Showcase', cta: 'Learn More', status: 'Planned' },
  { platform: 'Facebook', title: 'Meet Podcast Studio', cta: 'Book Demo', status: 'Planned' },
  { platform: 'Instagram', title: 'Podcast Creation Workflow', cta: 'Follow Us', status: 'Planned' },
  { platform: 'Facebook', title: 'Meet Subtitle Studio', cta: 'Learn More', status: 'Planned' },
  { platform: 'Instagram', title: 'Before and After Subtitles', cta: 'Save Post', status: 'Planned' },
  { platform: 'Facebook', title: 'Week 2 Product Recap', cta: 'Learn More', status: 'Planned' },
  { platform: 'Instagram', title: 'AI Media Studio Collection', cta: 'Follow Us', status: 'Planned' },
  { platform: 'Facebook', title: 'Meet Video Studio', cta: 'Book Demo', status: 'Planned' },
  { platform: 'Instagram', title: 'AI Video Creation Demo', cta: 'Watch Demo', status: 'Planned' },
  { platform: 'Facebook', title: '5 Ways AI Saves Marketing Time', cta: 'Learn More', status: 'Planned' },
  { platform: 'Instagram', title: 'Marketing Productivity Tips', cta: 'Save Post', status: 'Planned' },
  { platform: 'Facebook', title: 'Meet Background Music Studio', cta: 'Book Demo', status: 'Planned' },
  { platform: 'Instagram', title: 'Music Studio Sneak Peek', cta: 'Follow Us', status: 'Planned' },
  { platform: 'Facebook', title: 'Avatar Studio Preview', cta: 'Join Early Access', status: 'Planned' },
  { platform: 'Instagram', title: 'AI Avatar Showcase', cta: 'Join Early Access', status: 'Planned' },
  { platform: 'Facebook', title: 'How SMEs Can Use AI Media', cta: 'Learn More', status: 'Planned' },
  { platform: 'Instagram', title: 'Real Business Content Examples', cta: 'Save Post', status: 'Planned' },
  { platform: 'Facebook', title: 'Why We Built Velynxia', cta: 'Learn More', status: 'Planned' },
  { platform: 'Instagram', title: 'Founder Story', cta: 'Follow Journey', status: 'Planned' },
  { platform: 'Facebook', title: 'Official AI Media Launch', cta: 'Book Demo', status: 'Planned' },
  { platform: 'Instagram', title: 'Launch Day Celebration', cta: 'Book Demo', status: 'Planned' },
];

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
  if (!campaign.rowCount) {
    throw new Error(`Campaign not found: ${CAMPAIGN_NAME}`);
  }

  const campaignId = Number(campaign.rows[0].id);

  await client.query('BEGIN');

  const del = await client.query(
    "DELETE FROM marketing_social_posts WHERE campaign_id = $1 AND lower(platform) IN ('facebook', 'instagram')",
    [campaignId]
  );

  for (const item of posts) {
    const postContent = `${item.title}\n\nCTA: ${item.cta}`;
    await client.query(
      `INSERT INTO marketing_social_posts
        (campaign_id, post_title, platform, post_content, status, scheduled_date, published_date, engagement, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, NULL, NULL, 0, NOW(), NOW())`,
      [campaignId, item.title, item.platform, postContent, item.status]
    );
  }

  await client.query('COMMIT');

  const byPlatform = await client.query(
    `SELECT platform, COUNT(*)::int AS count
     FROM marketing_social_posts
     WHERE campaign_id = $1 AND lower(platform) IN ('linkedin', 'facebook', 'instagram')
     GROUP BY platform
     ORDER BY platform`,
    [campaignId]
  );

  const total = await client.query(
    `SELECT COUNT(*)::int AS count FROM marketing_social_posts WHERE campaign_id = $1`,
    [campaignId]
  );

  console.log(
    JSON.stringify(
      {
        campaignId,
        campaignName: campaign.rows[0].campaign_name,
        deletedFacebookInstagram: Number(del.rowCount || 0),
        insertedFacebookInstagram: posts.length,
        socialByPlatform: byPlatform.rows,
        totalSocialPosts: Number(total.rows[0].count || 0),
      },
      null,
      2
    )
  );

  await client.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
