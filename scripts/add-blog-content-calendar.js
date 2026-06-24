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

const CAMPAIGN_CANDIDATES = [
  'Velynxia AI Media Launch',
  'Velynxia AI Media Suite Launch',
];

const blogRows = [
  {
    week: 'Week 1',
    title: 'Introducing Velynxia AI Media Suite',
    purpose: 'Product Launch',
    status: 'Published',
    scheduledDate: null,
  },
  {
    week: 'Week 1',
    title: 'How AI Is Transforming Content Creation for SMEs',
    purpose: 'Education',
    status: 'Planned',
    scheduledDate: null,
  },
  {
    week: 'Week 2',
    title: 'Create Scripts, Voiceovers and Videos Faster with AI',
    purpose: 'Product Demo',
    status: 'Planned',
    scheduledDate: null,
  },
  {
    week: 'Week 3',
    title: 'Building Velynxia While Working Full Time',
    purpose: 'Founder Story',
    status: 'Planned',
    scheduledDate: null,
  },
  {
    week: 'Week 4',
    title: 'The Future of AI-Powered Business Content',
    purpose: 'Thought Leadership',
    status: 'Planned',
    scheduledDate: null,
  },
];

const derivedAssetsFromBlog1 = [
  {
    platform: 'LinkedIn',
    post_title: 'LinkedIn Post #1 - Introducing Velynxia AI Media Suite',
    post_content: 'Source Blog: Introducing Velynxia AI Media Suite\nFormat: LinkedIn Post\nCTA: Book a demo at velynxia.com',
    status: 'Planned',
  },
  {
    platform: 'Facebook',
    post_title: 'Facebook Post #1 - Introducing Velynxia AI Media Suite',
    post_content: 'Source Blog: Introducing Velynxia AI Media Suite\nFormat: Facebook Post\nCTA: Learn more on velynxia.com',
    status: 'Planned',
  },
  {
    platform: 'Instagram',
    post_title: 'Instagram Post #1 - Introducing Velynxia AI Media Suite',
    post_content: 'Source Blog: Introducing Velynxia AI Media Suite\nFormat: Instagram Post\nCTA: Follow and visit velynxia.com',
    status: 'Planned',
  },
  {
    platform: 'YouTube',
    post_title: '60-second launch video - Introducing Velynxia AI Media Suite',
    post_content: 'Source Blog: Introducing Velynxia AI Media Suite\nFormat: 60-second launch video\nOutput: YouTube Short/Video\nCTA: Book a demo',
    status: 'Planned',
  },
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
      `SELECT id, campaign_name
       FROM marketing_campaigns
       WHERE lower(campaign_name) = ANY($1::text[])
       ORDER BY id DESC
       LIMIT 1`,
      [CAMPAIGN_CANDIDATES.map((name) => name.toLowerCase())]
    );
  } catch (_e) {
    return await client.query(
      `SELECT id, name AS campaign_name
       FROM marketing_campaigns
       WHERE lower(name) = ANY($1::text[])
       ORDER BY id DESC
       LIMIT 1`,
      [CAMPAIGN_CANDIDATES.map((name) => name.toLowerCase())]
    );
  }
}

async function main() {
  const client = await connectClient();
  const today = new Date();
  const todayIso = toIsoDate(today);

  for (const row of blogRows) {
    if (!row.scheduledDate) {
      row.scheduledDate = todayIso;
    }
  }

  const campaign = await findCampaign(client);
  if (!campaign.rowCount) throw new Error(`Campaign not found. Tried: ${CAMPAIGN_CANDIDATES.join(', ')}`);
  const campaignId = Number(campaign.rows[0].id);

  await client.query('BEGIN');

  let insertedBlogs = 0;
  let updatedBlogs = 0;
  let insertedDerived = 0;
  let updatedDerived = 0;

  for (const blog of blogRows) {
    const content = `Week: ${blog.week}\nPurpose: ${blog.purpose}\nSource Type: Blog`;
    const existing = await client.query(
      `SELECT id
       FROM marketing_social_posts
       WHERE campaign_id = $1 AND lower(platform) = 'blog' AND lower(post_title) = lower($2)
       LIMIT 1`,
      [campaignId, blog.title]
    );

    if (existing.rowCount) {
      await client.query(
        `UPDATE marketing_social_posts
         SET post_content = $1, status = $2, scheduled_date = $3, updated_at = NOW()
         WHERE id = $4`,
        [content, blog.status, blog.scheduledDate, existing.rows[0].id]
      );
      updatedBlogs += 1;
    } else {
      await client.query(
        `INSERT INTO marketing_social_posts
          (campaign_id, post_title, platform, post_content, status, scheduled_date, published_date, engagement, created_at, updated_at)
         VALUES ($1, $2, 'Blog', $3, $4, $5, NULL, 0, NOW(), NOW())`,
        [campaignId, blog.title, content, blog.status, blog.scheduledDate]
      );
      insertedBlogs += 1;
    }
  }

  for (const asset of derivedAssetsFromBlog1) {
    const existing = await client.query(
      `SELECT id
       FROM marketing_social_posts
       WHERE campaign_id = $1 AND lower(platform) = lower($2) AND lower(post_title) = lower($3)
       LIMIT 1`,
      [campaignId, asset.platform, asset.post_title]
    );

    if (existing.rowCount) {
      await client.query(
        `UPDATE marketing_social_posts
         SET post_content = $1, status = $2, scheduled_date = $3, updated_at = NOW()
         WHERE id = $4`,
        [asset.post_content, asset.status, todayIso, existing.rows[0].id]
      );
      updatedDerived += 1;
    } else {
      await client.query(
        `INSERT INTO marketing_social_posts
          (campaign_id, post_title, platform, post_content, status, scheduled_date, published_date, engagement, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, NULL, 0, NOW(), NOW())`,
        [campaignId, asset.post_title, asset.platform, asset.post_content, asset.status, todayIso]
      );
      insertedDerived += 1;
    }
  }

  await client.query('COMMIT');

  const byPlatform = await client.query(
    `SELECT platform, COUNT(*)::int AS count
     FROM marketing_social_posts
     WHERE campaign_id = $1 AND lower(platform) IN ('blog', 'linkedin', 'facebook', 'instagram', 'youtube')
     GROUP BY platform
     ORDER BY platform`,
    [campaignId]
  );

  console.log(JSON.stringify({
    campaignId,
    campaignName: campaign.rows[0].campaign_name,
    blogsInserted: insertedBlogs,
    blogsUpdated: updatedBlogs,
    derivedInserted: insertedDerived,
    derivedUpdated: updatedDerived,
    byPlatform: byPlatform.rows,
  }, null, 2));

  await client.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
