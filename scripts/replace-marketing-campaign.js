const { Client } = require('pg');
const { randomUUID } = require('crypto');

async function run() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    await client.query('BEGIN');

    const before = await client.query('SELECT COUNT(*)::int AS c FROM marketing_campaigns');

    await client.query('DELETE FROM marketing_campaigns');

    const uuid = randomUUID();

    await client.query(
      `INSERT INTO marketing_campaigns
        (id_text_legacy, uuid, name, campaign_type, description, objective, channel, status, stage, owner_name, owner, budget, target_audience, primary_cta, landing_page_url, expected_leads, expected_revenue, actual_leads, actual_revenue, tags, "startDate", "endDate", "createdAt", "updatedAt")
       VALUES
        ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,ARRAY['velynxia','launch','ai-media'], NOW() - INTERVAL '14 days', NOW() + INTERVAL '45 days', NOW(), NOW())`,
      [
        uuid,
        uuid,
        'Velynxia AI Media Launch',
        'Product Launch',
        'Demonstration campaign for the Velynxia AI Media Suite launch.',
        'Generate qualified demos from LinkedIn, email, SMS, and landing page funnels.',
        'WEB',
        'ACTIVE',
        'Active',
        'Velynxia Marketing',
        'Velynxia Marketing',
        25000,
        'B2B founders and growth leaders in UK tech and media businesses',
        'Book a Demo',
        '/marketing/landing-pages/velynxia-ai-media-launch',
        320,
        125000,
        0,
        0,
      ]
    );

    const after = await client.query('SELECT id, name, status, channel FROM marketing_campaigns ORDER BY id');

    await client.query('COMMIT');

    console.log(
      JSON.stringify(
        {
          beforeCount: before.rows[0].c,
          afterCount: after.rowCount,
          campaigns: after.rows,
        },
        null,
        2
      )
    );
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
